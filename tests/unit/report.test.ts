// SPDX-License-Identifier: AGPL-3.0-or-later
import { problemReport } from "any2orca";
import { describe, expect, it } from "vitest";
import { browserOf, diagnosticsReport, failureReport, optionsLine, REPORT_PROBLEM_URL } from "../../src/core/report";
import { convertOptions, defaultSettings, type ConvertSettings } from "../../src/core/settings";

describe("browserOf", () => {
  it("gives the browser and its major version, not the system", () => {
    expect(browserOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:159.0) Gecko/20100101 Firefox/159.0")).toBe("Firefox 159");
    expect(browserOf("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/156.0.0.0 Safari/537.36 Edg/156.0.0.0")).toBe("Edge 156");
    expect(browserOf("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/156.0.0.0 Safari/537.36")).toBe("Chrome 156");
    expect(browserOf("something else")).toBe("unknown browser");
  });
});

describe("failureReport", () => {
  const facts = { code: "unsupported_slicer", slicer: "SuperSlicer", size: 19985, site: "site.example", browser: "Firefox 159", extensionVersion: "0.1.0", libraryVersion: "0.5.0" };
  it("holds the code, browser, site, size and versions", () => {
    expect(failureReport(facts)).toBe(
      "any2u1 failure report\nError: unsupported_slicer (SuperSlicer)\nBrowser: Firefox 159\nSite: site.example\nFile size: 19985 bytes\nany2u1 0.1.0, any2orca 0.5.0",
    );
  });
  it("leaves out what isn't known", () => {
    expect(failureReport({ browser: "Chrome 156", extensionVersion: "0.1.0", libraryVersion: "0.5.0" })).toBe(
      "any2u1 failure report\nError: unknown\nBrowser: Chrome 156\nany2u1 0.1.0, any2orca 0.5.0",
    );
  });
  it("can't carry a line break, markup or a long string from outside", () => {
    const text = failureReport({ ...facts, slicer: "A\nInjected: line <b>", site: "x".repeat(500) });
    expect(text.split("\n").length).toBe(6);
    expect(text).not.toContain("<");
    expect(Math.max(...text.split("\n").map((line) => line.length))).toBeLessThan(120);
  });
  it("says the options it was converted with, the print settings option among them", () => {
    expect(failureReport({ ...facts, convert: defaultSettings().convert })).toBe(
      "any2u1 failure report\nError: unsupported_slicer (SuperSlicer)\nBrowser: Firefox 159\nSite: site.example\nFile size: 19985 bytes\nOptions: nozzle 0.4; Snapmaker Orca newest; filament names original; high flow none; hardened nozzles no; print settings changed\nany2u1 0.1.0, any2orca 0.5.0",
    );
    expect(failureReport({ ...facts, convert: { ...defaultSettings().convert, printSettings: "file" } })).toContain("; print settings file\n");
  });
  const chosen: ConvertSettings = { snapmakerOrcaVersion: "2.4.1", nozzle: "0.6", layerHeight: 0.18, highFlowToolheads: [true, false, true, false], hardenedNozzles: true, filamentNames: "polymaker", printSettings: "file" };
  it("names every option chosen", () => {
    expect(optionsLine(chosen)).toBe("nozzle 0.6; Snapmaker Orca 2.4.1; filament names polymaker; high flow toolheads 1 and 3; hardened nozzles yes; print settings file; layer height 0.18 mm");
  });
  it.each([
    ["the defaults", defaultSettings().convert],
    ["every option chosen", chosen],
  ])("says each option in the words the library's own problem report uses for it, in its order: %s", (_, convert) => {
    // What is sent for these options, which the library's report is given; it says "newest" when no release is sent, as for Newest here.
    const { snapmakerOrcaVersion, nozzle, layerHeight, filamentComplianceMode, highFlowHotends, hardenedNozzles, printSettings } = convertOptions(convert, ["2.4.2", "2.4.1"], true, [0.18]);
    const report = problemReport({ options: { snapmakerOrcaVersion, nozzle, layerHeight, filamentComplianceMode, highFlowHotends, hardenedNozzles, printSettings } });
    const theirs = report.split("\n").find((line) => line.startsWith("Options: "))!.slice("Options: ".length).split("; ");
    const ours = optionsLine(convert).split("; ");
    for (const part of ours) expect(theirs, part).toContain(part);
    const places = ours.map((part) => theirs.indexOf(part));
    expect(places).toEqual([...places].sort((x, y) => x - y));
  });
  it("names no file, address or message, since each can identify a model", () => {
    expect(Object.keys(facts)).not.toContain("name");
    expect(failureReport(facts)).not.toMatch(/\.3mf|https?:/i);
  });
});

describe("diagnosticsReport", () => {
  it("is just the environment", () => {
    expect(diagnosticsReport({ browser: "Edge 156", extensionVersion: "0.1.0", libraryVersion: "0.5.0" })).toBe("any2u1 diagnostics\nBrowser: Edge 156\nany2u1 0.1.0, any2orca 0.5.0");
  });
});

describe("where a report goes", () => {
  it("is the project's bug report form, at a fixed https address that carries nothing from the report", () => {
    const url = new URL(REPORT_PROBLEM_URL);
    expect(url.protocol).toBe("https:");
    expect(url.host).toBe("github.com");
    expect(url.pathname).toBe("/KuzuriAo/any2u1/issues/new");
    expect([...url.searchParams]).toEqual([["template", "bug_report.yml"]]);
  });
});

