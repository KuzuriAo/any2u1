// SPDX-License-Identifier: AGPL-3.0-or-later
// Checks the static site's metadata, structured data, FAQ parity, sitemap and robots.txt.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SITE_ORIGIN = "https://any2u1.kuzuriao.com";
const PAGES = [
  { file: "site/index.html", canonical: `${SITE_ORIGIN}/`, title: "any2u1: 3MF downloads into Snapmaker U1 files" },
  { file: "site/privacy.html", canonical: `${SITE_ORIGIN}/privacy`, title: "any2u1 privacy policy" },
] as const;

const sitePath = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const readSite = (path: string): string => {
  const full = sitePath(path);
  expect(existsSync(full), `missing required site file: ${path}`).toBe(true);
  return readFileSync(full, "utf-8");
};

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function visibleText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of tag.matchAll(/([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const key = match[1];
    if (key) attrs[key.toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? "");
  }
  return attrs;
}

function tags(html: string, name: string): Array<Record<string, string>> {
  const regex = new RegExp(`<${name}\\b[^>]*>`, "gi");
  return [...html.matchAll(regex)].map((match) => parseAttributes(match[0]));
}

function jsonLdBlocks(html: string): Array<Record<string, unknown>> {
  const matches = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  return matches.map((match, index) => {
    try {
      return JSON.parse(match[1] ?? "") as Record<string, unknown>;
    } catch (error) {
      throw new Error(`JSON-LD block #${index + 1} failed to parse: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
}

describe("site metadata and structured data", () => {
  for (const page of PAGES) {
    it(`${page.file} has exactly one canonical link matching ${page.canonical}`, () => {
      const html = readSite(page.file);
      const canonicals = tags(html, "link").filter((link) => link.rel === "canonical");
      expect(canonicals.length, `${page.file} must have exactly one <link rel="canonical">`).toBe(1);
      expect(canonicals[0]?.href, `${page.file} canonical href must match`).toBe(page.canonical);
    });
  }

  it("site/sitemap.xml lists exactly the two canonical URLs and no optional date or priority tags", () => {
    const xml = readSite("site/sitemap.xml");
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => (match[1] ?? "").trim());
    const expectedCanonicals = PAGES.map((page) => page.canonical);

    expect(locs, "sitemap.xml must list exactly the two canonical URLs").toEqual(expectedCanonicals);
    for (const loc of locs) {
      expect(expectedCanonicals, `sitemap <loc> ${loc} must be a canonical URL`).toContain(loc);
    }
    expect(xml, "sitemap.xml must not include <lastmod>").not.toMatch(/<lastmod\b/i);
    expect(xml, "sitemap.xml must not include <changefreq>").not.toMatch(/<changefreq\b/i);
    expect(xml, "sitemap.xml must not include <priority>").not.toMatch(/<priority\b/i);
  });

  for (const page of PAGES) {
    it(`${page.file} has Open Graph and Twitter summary tags, matching description, and no preview image`, () => {
      const html = readSite(page.file);
      const metas = tags(html, "meta");
      const byName = (name: string) => metas.filter((m) => m.name === name).map((m) => m.content ?? "");
      const byProp = (prop: string) => metas.filter((m) => m.property === prop).map((m) => m.content ?? "");

      const descriptions = byName("description");
      expect(descriptions.length, `${page.file} must have one <meta name="description">`).toBe(1);
      expect((descriptions[0] ?? "").length, `${page.file} description must be non-empty`).toBeGreaterThan(0);

      expect(byProp("og:type"), `${page.file} og:type must be website`).toEqual(["website"]);
      expect(byProp("og:site_name"), `${page.file} og:site_name must be any2u1`).toEqual(["any2u1"]);
      expect(byProp("og:title"), `${page.file} og:title must match page title`).toEqual([page.title]);
      expect(byProp("og:description"), `${page.file} og:description must equal meta description`).toEqual(descriptions);
      expect(byProp("og:url"), `${page.file} og:url must equal canonical URL`).toEqual([page.canonical]);
      expect(byName("twitter:card"), `${page.file} twitter:card must be summary`).toEqual(["summary"]);

      expect(byProp("og:image"), `${page.file} must not declare og:image`).toEqual([]);
      expect(byName("twitter:image"), `${page.file} must not declare twitter:image`).toEqual([]);
    });
  }

  it("site/index.html description matches og:description and SoftwareApplication JSON-LD description", () => {
    const html = readSite("site/index.html");
    const metas = tags(html, "meta");
    const metaDesc = metas.find((m) => m.name === "description")?.content;
    const ogDesc = metas.find((m) => m.property === "og:description")?.content;
    const blocks = jsonLdBlocks(html);
    const app = blocks.find((block) => block["@type"] === "SoftwareApplication");

    expect(metaDesc, "index.html must have <meta name=\"description\">").toBeTruthy();
    expect(ogDesc, "index.html must have <meta property=\"og:description\">").toBe(metaDesc);
    expect(app, "index.html must contain a SoftwareApplication JSON-LD block").toBeDefined();
    expect(app?.description, "SoftwareApplication JSON-LD description must equal meta description").toBe(metaDesc);
  });

  it("site/index.html has valid SoftwareApplication and FAQPage JSON-LD blocks without disallowed properties", () => {
    const html = readSite("site/index.html");
    const blocks = jsonLdBlocks(html);

    expect(blocks.length, "index.html must have exactly two JSON-LD blocks").toBe(2);
    for (const block of blocks) {
      expect(block["@context"], "every JSON-LD block must use https://schema.org").toBe("https://schema.org");
    }

    expect(blocks.map((block) => block["@type"]), "JSON-LD @types must be SoftwareApplication and FAQPage").toEqual([
      "SoftwareApplication",
      "FAQPage",
    ]);

    const app = blocks[0];
    expect(app, "SoftwareApplication must omit softwareVersion").not.toHaveProperty("softwareVersion");
    expect(app, "SoftwareApplication must omit image").not.toHaveProperty("image");
    expect(app, "SoftwareApplication must omit codeRepository").not.toHaveProperty("codeRepository");
  });

  it("site/index.html Common questions section has four items matching FAQPage JSON-LD word for word", () => {
    const html = readSite("site/index.html");
    const sectionMatch = html.match(/<h2>Common questions<\/h2>([\s\S]*?)<h2>What it asks for<\/h2>/);
    expect(sectionMatch, "index.html must have a Common questions section before What it asks for").not.toBeNull();

    const faqHtml = sectionMatch?.[1] ?? "";
    const items = [...faqHtml.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((match) => ({
      question: visibleText(match[1] ?? ""),
      answer: visibleText(match[2] ?? ""),
    }));

    expect(items.length, "Common questions section must have exactly four questions").toBe(4);

    const faqBlock = jsonLdBlocks(html).find((block) => block["@type"] === "FAQPage");
    expect(faqBlock, "index.html must have a FAQPage JSON-LD block").toBeDefined();

    const entities = faqBlock?.mainEntity as Array<{
      "@type"?: string;
      name?: string;
      acceptedAnswer?: { "@type"?: string; text?: string };
    }>;
    expect(Array.isArray(entities), "FAQPage mainEntity must be an array").toBe(true);
    expect(entities.length, "FAQPage mainEntity must have four questions").toBe(4);

    const jsonFaq = entities.map((entry, idx) => {
      expect(entry["@type"], `FAQPage entry #${idx + 1} must be a Question`).toBe("Question");
      expect(entry.acceptedAnswer?.["@type"], `FAQPage answer #${idx + 1} must be an Answer`).toBe("Answer");
      return {
        question: (entry.name ?? "").trim(),
        answer: (entry.acceptedAnswer?.text ?? "").trim(),
      };
    });

    expect(jsonFaq, "FAQPage questions and answers must match visible HTML text word for word").toEqual(items);
  });

  it("both pages link Privacy to /privacy, link header brand to /, and never link privacy.html", () => {
    for (const page of PAGES) {
      const html = readSite(page.file);
      expect(html, `${page.file} must not link to privacy.html`).not.toContain("privacy.html");
      expect(html, `${page.file} must not link to the page with a relative ./ (use /)`).not.toContain('href="./"');

      const anchors = tags(html, "a");
      const privacyLinks = anchors.filter((a) => a.href === "/privacy");
      expect(privacyLinks.length, `${page.file} must link to /privacy`).toBeGreaterThanOrEqual(
        page.file === "site/index.html" ? 2 : 1,
      );

      const headerMatch = html.match(/<header>([\s\S]*?)<\/header>/);
      expect(headerMatch, `${page.file} must have a <header>`).not.toBeNull();
      const headerBrandLink = (headerMatch?.[1] ?? "").match(/<a\s+href="([^"]+)">any2u1<\/a>/);
      expect(headerBrandLink?.[1], `${page.file} header any2u1 link must be /`).toBe("/");
    }
  });

  it("site/index.html links the sample project, which is a fixture the site is deployed with", () => {
    const html = readSite("site/index.html");
    const link = /<a href="\/samples\/([a-z0-9.-]+\.3mf)" download>/.exec(html);
    expect(link, "the page must link its sample as /samples/<name>.3mf").not.toBeNull();
    expect(existsSync(sitePath(`tests/fixtures/${link![1]}`)), `tests/fixtures/${link![1]} must exist: the site is deployed with it`).toBe(true);
  });

  it("site/robots.txt has one wildcard group with Content-Signal, Allow, Disallow /samples/, and Sitemap", () => {
    const text = readSite("site/robots.txt");
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));

    const userAgents = lines.filter((line) => /^user-agent:/i.test(line));
    expect(userAgents, "robots.txt must have exactly one User-agent line: User-agent: *").toEqual(["User-agent: *"]);

    const disallows = lines.filter((line) => /^disallow:/i.test(line));
    expect(disallows, "robots.txt must have exactly one Disallow line: Disallow: /samples/").toEqual([
      "Disallow: /samples/",
    ]);

    const signals = lines.filter((line) => /^content-signal:/i.test(line));
    expect(signals, "robots.txt must have exactly one Content-Signal line").toEqual([
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    ]);

    const sitemaps = lines.filter((line) => /^sitemap:/i.test(line));
    expect(sitemaps, "robots.txt must have exactly one Sitemap line").toEqual([
      `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    ]);

    // Check that Content-Signal, Allow, and Disallow appear inside the User-agent: * group (before blank-separated Sitemap).
    const groups = text
      .trim()
      .split(/\r?\n\s*\r?\n/)
      .map((block) => block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean));
    const wildcardGroup = groups.find((group) => group[0] === "User-agent: *");
    expect(wildcardGroup, "robots.txt must have a User-agent: * group").toBeDefined();
    expect(wildcardGroup, "Content-Signal must be inside the User-agent: * group").toContain(
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    );
    expect(wildcardGroup, "Allow: / must be inside the User-agent: * group").toContain("Allow: /");
    expect(wildcardGroup, "Disallow: /samples/ must be inside the User-agent: * group").toContain(
      "Disallow: /samples/",
    );
  });
});
