// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Chrome, Edge and Brave ignore the name an extension gives the download API when any other extension listens for file
 * names, as download managers do. A converted file was then saved under its blob's id, with no `.3mf`.
 */
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { zipSync } from "fflate";
import { fixture, fixturePath, launch, SAMPLE, type Session } from "./helpers";

const OUTPUT = SAMPLE.replace(/\.3mf$/, "_U1.3mf");

/** Another extension that listens for file names, and answers each with `answer`. */
function namingExtension(answer: string): string {
  const folder = mkdtempSync(join(tmpdir(), "naming-extension-"));
  writeFileSync(join(folder, "manifest.json"), JSON.stringify({ manifest_version: 3, name: "Names downloads", version: "1", permissions: ["downloads"], background: { service_worker: "names.js" } }));
  writeFileSync(join(folder, "names.js"), `chrome.downloads.onDeterminingFilename.addListener((item, suggest) => { ${answer} });`);
  return folder;
}

let session: Session;
test.afterEach(async () => {
  await session.close();
});

const names = () => readdirSync(session.downloads, { recursive: true }).map(String).filter((name) => name !== "sorted").sort();

for (const [what, answer, saved] of [
  ["has nothing to say", "", OUTPUT],
  ["answers without a name", "suggest();", OUTPUT],
  ["sorts downloads into a folder", 'suggest({ filename: "sorted/" + item.filename });', join("sorted", OUTPUT)],
] as const) {
  test(`a converted file keeps its name beside an extension that ${what}`, async () => {
    session = await launch(undefined, { others: [namingExtension(answer)] });
    const page = await session.open("convert.html");
    await page.setInputFiles("#file", fixturePath(SAMPLE));
    await expect(page.locator(".converted .saved .show")).toBeVisible();
    await expect(page.locator(".converted strong")).toHaveText(OUTPUT);
    expect(names()).toEqual([saved]);
    // It's still the extension's own save, so it gets no offer.
    await page.waitForTimeout(500);
    expect(await session.pendingCount()).toBe(0);
  });
}

test("every file of a zip keeps its name beside such an extension", async () => {
  session = await launch(undefined, { others: [namingExtension("suggest();")] });
  const page = await session.open("convert.html");
  const folder = mkdtempSync(join(tmpdir(), "zip-"));
  const sample = new Uint8Array(fixture(SAMPLE));
  writeFileSync(join(folder, "models.zip"), zipSync({ "a.3mf": sample, "b.3mf": sample, "more/b.3mf": sample }));
  await page.setInputFiles("#file", join(folder, "models.zip"));
  await expect(page.locator(".converted .saved .show")).toHaveCount(3);
  expect(names()).toEqual(["a_U1.3mf", "b_U1 (1).3mf", "b_U1.3mf"]);
});

test("with Ask where to save on, the browser gets the name too", async () => {
  session = await launch(undefined, { others: [namingExtension("suggest();")] });
  await session.worker.evaluate(() => chrome.storage.local.set({ settings: { askWhereToSave: true } }));
  const page = await session.context.newPage();
  // A driver can't answer the Save dialog, so this saves without it. The dialog starts from the same name.
  await page.addInitScript(() => {
    const real = chrome.downloads.download.bind(chrome.downloads);
    chrome.downloads.download = ((options: chrome.downloads.DownloadOptions) => real({ ...options, saveAs: false })) as typeof chrome.downloads.download;
  });
  await page.goto(`${session.origin}/convert.html`);
  await page.setInputFiles("#file", fixturePath(SAMPLE));
  await expect(page.locator(".converted .saved .show")).toBeVisible();
  await expect(page.locator(".converted .saved")).toContainText("Saved where you chose");
  expect(names()).toEqual([OUTPUT]);
});
