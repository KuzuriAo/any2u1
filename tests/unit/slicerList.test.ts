// SPDX-License-Identifier: AGPL-3.0-or-later
// The supported slicers are named in several files. This is the one list, in the one order, and each file must say it
// the same way, so adding a slicer in one place and missing another fails here.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SLICERS = ["Bambu Studio", "OrcaSlicer", "Creality Print", "Anycubic Slicer Next", "ElegooSlicer", "Flash Studio", "QIDI Studio", "PrusaSlicer"];
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), "utf-8");

/** The list as prose, with either closing word: "A, B and C" or "A, B or C". */
const sentences = (closing: "and" | "or") => `${SLICERS.slice(0, -1).join(", ")} ${closing} ${SLICERS.at(-1)}`;
const count = (text: string, part: string) => text.split(part).length - 1;
/** How many times the file names the first slicer of the list, which is where each full list begins. */
const starts = (text: string) => count(text, `${SLICERS[0]}, `);

const places: Array<{ file: string; closing: "and" | "or"; times: number }> = [
  { file: "README.md", closing: "and", times: 1 },
  { file: "site/index.html", closing: "and", times: 5 },
  { file: "convert.html", closing: "or", times: 1 },
];

describe("the supported slicers", () => {
  for (const { file, closing, times } of places) {
    it(`${file} names all of them, in order, ${times} time${times === 1 ? "" : "s"}`, () => {
      const text = read(file);
      expect(count(text, sentences(closing))).toBe(times);
      // No other list starting from the same slicer that stops short or reorders.
      expect(starts(text)).toBe(times);
    });
  }

  it("the package description names all of them, in order", () => {
    const { description } = JSON.parse(read("package.json")) as { description: string };
    expect(description).toContain(sentences("or"));
    expect(starts(description)).toBe(1);
  });

  it("the README's table of supported slicers has them in order", () => {
    const table = read("README.md").split("## Supported slicers")[1]?.split("\n## ")[0] ?? "";
    const rows = table.split("\n").filter((line) => line.startsWith("| ")).slice(1);
    expect(rows.map((row) => row.split("|")[1]?.trim())).toEqual(SLICERS);
  });

  it("site/index.html JSON-LD description and featureList name all of them, in order", () => {
    const html = read("site/index.html");
    const blocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(
      (match) => JSON.parse(match[1] ?? "") as { "@type"?: string; description?: string; featureList?: string[] },
    );
    const app = blocks.find((block) => block["@type"] === "SoftwareApplication");
    expect(app, "site/index.html must contain a SoftwareApplication JSON-LD block").toBeDefined();

    const description = app?.description ?? "";
    expect(description).toContain(sentences("and"));
    expect(starts(description)).toBe(1);

    const features = (app?.featureList ?? []).join("\n");
    expect(features).toContain(sentences("and"));
    expect(starts(features)).toBe(1);
  });
});
