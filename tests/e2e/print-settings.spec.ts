// SPDX-License-Identifier: AGPL-3.0-or-later
import { convert, type ConvertOptions } from "any2orca";
import { bundledProfileSource } from "any2orca/node";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { PRINT_SETTINGS_HELP, PRINT_SETTINGS_LABEL } from "../../src/core/settings";
import { expectOnlyThese, fixture, fixturePath, launch, SAMPLE, setSettings, sha256, startSite, superSlicerProject, type Session } from "./helpers";

/** Saved again in OrcaSlicer, which named its presets after the file and marked none of the creator's settings as changed. */
const RESAVED = "orcaslicer-2.5.3-reset.3mf";
/** Saved in OrcaSlicer on an empty settings folder: the creator's changes stay marked. */
const MARKED = "orcaslicer-2.5.3-fresh-reset.3mf";
const AGAIN = "Convert again, keeping this file's print settings";
const UNMARKED_NOTE = "This project was saved again in a second slicer that doesn't mark the creator's print settings as changed";
const KEPT_NOTE = /^Kept \d+ of this file's print settings that weren't marked as changed/;
const NOTHING_NOTE = "\"Keep this file's print settings\" changed nothing:";

let session: Session;
test.beforeEach(async () => {
  session = await launch();
});
test.afterEach(async () => {
  await session.close();
});

const library = (name: string, options: Partial<ConvertOptions> = {}) => convert(fixture(name), { profiles: bundledProfileSource(), highFlowHotends: false, hardenedNozzles: false, ...options });
const outputOf = (name: string) => name.replace(/\.3mf$/, "_U1.3mf");
const storedPrintSettings = () => session.worker.evaluate(async () => ((await chrome.storage.local.get("settings")).settings as { convert?: { printSettings?: string } } | undefined)?.convert?.printSettings);

/** The three settings the scene sets by hand, as the converted file has them. */
function sceneSettings(file: Buffer): { walls: string; top: string; infill: string } {
  const settings = JSON.parse(strFromU8(unzipSync(new Uint8Array(file))["Metadata/project_settings.config"]!)) as Record<string, string>;
  return { walls: settings.wall_loops!, top: settings.top_surface_pattern!, infill: settings.sparse_infill_pattern! };
}

const notesOf = (page: Page, nth = 0) => page.locator(".converted").nth(nth).locator(".notes li").allTextContents();

test("the print settings option is off by default, labeled and explained as decided, and stays as set on both pages", async () => {
  const page = await session.open("convert.html");
  await page.locator("summary").click();
  const box = page.locator("#keep-print-settings");
  await expect(box).not.toBeChecked();
  const field = page.locator(".field").filter({ has: box });
  await expect(field.locator("label")).toHaveText(PRINT_SETTINGS_LABEL);
  await expect(field.locator(".help")).toHaveText(PRINT_SETTINGS_HELP);
  await box.check();
  await expect.poll(storedPrintSettings).toBe("file");
  await page.reload();
  await page.locator("summary").click();
  await expect(page.locator("#keep-print-settings")).toBeChecked();

  const settings = await session.open("settings.html");
  await expect(settings.locator("#keep-print-settings")).toBeChecked();
  await settings.locator("#keep-print-settings").uncheck();
  await expect.poll(storedPrintSettings).toBe("changed");
  // The convert page left open shows the change made on the other page.
  await expect(page.locator("#keep-print-settings")).not.toBeChecked();
});

test("a project saved again with its print settings unmarked: the note and the U1's 2 wall loops by default, then converted again keeping them", async () => {
  const page = await session.open("convert.html");
  await page.setInputFiles("#file", fixturePath(RESAVED));
  const first = page.locator(".converted").first();
  await expect(first.locator("strong")).toHaveText(outputOf(RESAVED));
  const plain = await library(RESAVED);
  expect(await notesOf(page)).toEqual(plain.report.notes.map((note) => note.text));
  expect((await notesOf(page)).some((text) => text.startsWith(UNMARKED_NOTE))).toBe(true);
  const saved = await session.savedFile(outputOf(RESAVED));
  expect(sha256(saved)).toBe(sha256(plain.output));
  expect(sceneSettings(saved).walls).toBe("2");

  // Beside the notes, after them, and before the filaments.
  const again = first.locator("button.again");
  await expect(again).toHaveText(AGAIN);
  expect(await first.evaluate((item) => [...item.children].map((child) => child.className || child.tagName))).toEqual(["STRONG", "saved", "notes", "again", "H3", "filaments"]);
  const before = session.requests.length;
  await again.click();
  await expect(again).toHaveCount(0);
  const second = page.locator(".converted").nth(1);
  // The same name is taken, so the browser numbers the second file, and the result names it as saved.
  const secondName = outputOf(RESAVED).replace(/\.3mf$/, " (1).3mf");
  await expect(second.locator("strong")).toHaveText(secondName);
  const kept = await library(RESAVED, { printSettings: "file" });
  expect(await notesOf(page, 1)).toEqual(kept.report.notes.map((note) => note.text));
  expect((await notesOf(page, 1)).some((text) => KEPT_NOTE.test(text))).toBe(true);
  const keptFile = await session.savedFile(secondName);
  expect(sha256(keptFile)).toBe(sha256(kept.output));
  expect(sceneSettings(keptFile)).toEqual({ walls: "3", top: "concentric", infill: "gyroid" });
  await expect(page.locator("button.again")).toHaveCount(0);
  // Nothing but the extension's own files, and the setting stays as it was.
  expect(session.requests.slice(before).filter((url) => !url.startsWith(`${session.origin}/`) && !/^(blob|data):/.test(url))).toEqual([]);
  expect(await storedPrintSettings()).toBe("changed");
});

test("a download saved again with its print settings unmarked converts again in the small window from the one fetch, with no second", async () => {
  const site = await startSite(fixture(RESAVED));
  try {
    await site.download(session, "/open/desk.3mf");
    const offer = await session.offerWindow();
    await offer.locator("button.primary").click();
    await expect(offer.locator(".converted strong")).toHaveText("desk_U1.3mf");
    expect(site.countFor("/open/desk.3mf")).toBe(2); // The download and the extension's one fetch.
    const again = offer.locator(".converted button.again");
    await expect(again).toHaveText(AGAIN);
    await again.scrollIntoViewIfNeeded();
    await expect(again).toBeInViewport();
    await again.click();
    await expect(offer.locator(".converted strong")).toHaveText(["desk_U1.3mf", "desk_U1 (1).3mf"]);
    const kept = await library(RESAVED, { printSettings: "file" });
    expect(sha256(await session.savedFile("desk_U1 (1).3mf"))).toBe(sha256(kept.output));
    expect(site.countFor("/open/desk.3mf")).toBe(2);
    expectOnlyThese(session.requests, session.origin, [`${site.url}/`]);
  } finally {
    await site.close();
  }
});

test("with the option on, a project saved again keeps its print settings at once: 3 wall loops, concentric top, gyroid infill, and no button", async () => {
  await setSettings(session, { convert: { printSettings: "file" } });
  const page = await session.open("convert.html");
  await page.setInputFiles("#file", fixturePath(RESAVED));
  await expect(page.locator(".converted strong")).toHaveText(outputOf(RESAVED));
  const kept = await library(RESAVED, { printSettings: "file" });
  expect(await notesOf(page)).toEqual(kept.report.notes.map((note) => note.text));
  expect((await notesOf(page)).some((text) => KEPT_NOTE.test(text))).toBe(true);
  const saved = await session.savedFile(outputOf(RESAVED));
  expect(sha256(saved)).toBe(sha256(kept.output));
  expect(sceneSettings(saved)).toEqual({ walls: "3", top: "concentric", infill: "gyroid" });
  await expect(page.locator("button.again")).toHaveCount(0);
  expectOnlyThese(session.requests, session.origin);
});

test("a project saved with its changes marked gets neither note and no button, and with the option on, the note that it changed nothing", async () => {
  const page = await session.open("convert.html");
  await page.setInputFiles("#file", fixturePath(MARKED));
  await expect(page.locator(".converted strong")).toHaveText(outputOf(MARKED));
  const plain = await library(MARKED);
  const notes = await notesOf(page);
  expect(notes).toEqual(plain.report.notes.map((note) => note.text));
  expect(notes.filter((text) => text.startsWith(UNMARKED_NOTE) || KEPT_NOTE.test(text) || text.startsWith(NOTHING_NOTE))).toEqual([]);
  expect(sha256(await session.savedFile(outputOf(MARKED)))).toBe(sha256(plain.output));
  await expect(page.locator("button.again")).toHaveCount(0);

  await page.locator("#clear-results").click();
  await page.locator("summary").click();
  await page.locator("#keep-print-settings").check();
  await expect.poll(storedPrintSettings).toBe("file");
  await page.setInputFiles("#file", fixturePath(MARKED));
  await expect(page.locator(".converted strong")).toHaveText(outputOf(MARKED).replace(/\.3mf$/, " (1).3mf"));
  const on = await library(MARKED, { printSettings: "file" });
  expect(await notesOf(page)).toEqual(on.report.notes.map((note) => note.text));
  expect((await notesOf(page)).filter((text) => text.startsWith(NOTHING_NOTE))).toHaveLength(1);
  expect((await notesOf(page)).some((text) => text.startsWith(UNMARKED_NOTE) || KEPT_NOTE.test(text))).toBe(false);
  expect(sha256(await session.savedFile(outputOf(MARKED).replace(/\.3mf$/, " (1).3mf")))).toBe(sha256(on.output));
  // The same settings as without the option: it changed nothing.
  expect(sceneSettings(Buffer.from(on.output))).toEqual(sceneSettings(Buffer.from(plain.output)));
});

test("the offer to convert again goes once another file starts converting, since only one project stays open", async () => {
  const page = await session.open("convert.html");
  await page.setInputFiles("#file", fixturePath(RESAVED));
  await expect(page.locator(".converted button.again")).toHaveCount(1);
  await page.setInputFiles("#file", fixturePath(SAMPLE));
  await expect(page.locator(".converted strong")).toHaveText([outputOf(RESAVED), outputOf(SAMPLE)]);
  await expect(page.locator("button.again")).toHaveCount(0);

  // And the next such file offers it again.
  await page.setInputFiles("#file", fixturePath(RESAVED));
  await expect(page.locator(".converted").nth(2).locator("button.again")).toHaveText(AGAIN);
  await page.locator("#clear-results").click();
  await expect(page.locator("button.again")).toHaveCount(0);
});

test("a failure's report names the print settings option as it was set", async () => {
  await setSettings(session, { convert: { printSettings: "file" } });
  const page = await session.open("convert.html");
  await page.setInputFiles("#file", { name: "made-up-model.3mf", mimeType: "model/3mf", buffer: superSlicerProject() });
  await page.locator(".failed .report-text summary").click();
  await expect(page.locator(".failed .report-text pre")).toContainText(
    "Options: nozzle 0.4; Snapmaker Orca newest; filament names original; high flow none; hardened nozzles no; print settings file\n",
  );
});
