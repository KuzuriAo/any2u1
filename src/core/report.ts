// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * The text a user can copy into a bug report. It holds the failure's code, the browser, the site's host, the file's size
 * and the versions, and nothing that names the model or the user: no file name, no address, no message text (a message
 * can name something inside the file).
 */

import type { ConvertSettings } from "./settings";

/** Where a report goes: a new issue on the project's tracker, with the bug report form. */
export const REPORT_PROBLEM_URL = "https://github.com/KuzuriAo/any2u1/issues/new?template=bug_report.yml";

export type ReportFacts = {
  code?: string;
  /** With `unsupported_slicer`: the slicer's name, as the library gives it. */
  slicer?: string;
  size?: number;
  site?: string | null;
  /** The options the file was converted with. */
  convert?: ConvertSettings;
  browser: string;
  extensionVersion: string;
  libraryVersion: string;
};

/** "Firefox 159", "Edge 156", "Chrome 156": the browser and its major version only, not the system. */
export function browserOf(userAgent: string): string {
  for (const [name, pattern] of [["Firefox", /Firefox\/(\d+)/], ["Edge", /Edg\/(\d+)/], ["Chrome", /Chrome\/(\d+)/]] as const) {
    const major = pattern.exec(userAgent)?.[1];
    if (major !== undefined) return `${name} ${major}`;
  }
  return "unknown browser";
}

const MAX_FIELD = 80;
const clean = (value: string) => value.replace(/[^\w .:/-]/g, "?").slice(0, MAX_FIELD);

export function failureReport(facts: ReportFacts): string {
  const lines = [
    "any2u1 failure report",
    `Error: ${clean(facts.code ?? "unknown")}${facts.slicer ? ` (${clean(facts.slicer)})` : ""}`,
    `Browser: ${clean(facts.browser)}`,
    ...(facts.site ? [`Site: ${clean(facts.site)}`] : []),
    ...(typeof facts.size === "number" ? [`File size: ${facts.size} bytes`] : []),
    ...(facts.convert ? [`Options: ${optionsLine(facts.convert)}`] : []),
    versions(facts),
  ];
  return lines.join("\n");
}

/** "1, 2 and 3". */
const list = (items: readonly number[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/**
 * The options, in the words and order of the library's own problem report, so a report reads the same from either. From
 * the parsed settings only, so it holds nothing from a file or a page.
 */
export function optionsLine(convert: ConvertSettings): string {
  const toolheads = convert.highFlowToolheads.flatMap((on, index) => (on ? [index + 1] : []));
  return [
    `nozzle ${convert.nozzle}`,
    `Snapmaker Orca ${convert.snapmakerOrcaVersion ?? "newest"}`,
    `filament names ${convert.filamentNames}`,
    `high flow ${toolheads.length > 0 ? `toolheads ${list(toolheads)}` : "none"}`,
    `hardened nozzles ${convert.hardenedNozzles ? "yes" : "no"}`,
    `print settings ${convert.printSettings}`,
    ...(convert.layerHeight !== null ? [`layer height ${Number(convert.layerHeight.toFixed(3))} mm`] : []),
  ].join("; ");
}

/** Just the environment, for the settings page. */
export function diagnosticsReport(facts: Pick<ReportFacts, "browser" | "extensionVersion" | "libraryVersion">): string {
  return ["any2u1 diagnostics", `Browser: ${clean(facts.browser)}`, versions(facts)].join("\n");
}

const versions = (facts: Pick<ReportFacts, "extensionVersion" | "libraryVersion">) =>
  `any2u1 ${clean(facts.extensionVersion)}, any2orca ${clean(facts.libraryVersion)}`;
