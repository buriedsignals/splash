import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countryName, formatDate, formatNumber, localeOf, monthName } from "../craft/_shared/locale.mjs";

// U19 (R14): numbers, dates, country and month names come from the story's language, never a tag fixed in the kit.
const roots: string[] = [];
function beatIn({ language, newsroom }: { language?: string; newsroom?: string }) {
  const root = mkdtempSync(join(tmpdir(), "locale-"));
  roots.push(root);
  const beat = join(root, "stories", "s", "beats", "1");
  mkdirSync(beat, { recursive: true });
  if (newsroom) writeFileSync(join(root, "NEWSROOM.md"), `---\nname: Test\nlanguages: ${newsroom}\n---\n`);
  if (language) writeFileSync(join(root, "stories", "s", "STORYBOARD.md"), `---\nlanguage: ${language}\n---\n\n# Story\n`);
  return beat;
}
afterAll(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));

describe("a number in the story's language", () => {
  it("should print 12345.6 as 12 345,6 in a French story", () => {
    expect(formatNumber(beatIn({ language: "fr" }), 12345.6)).toBe("12 345,6");
  });
  it("should print 12345.6 as 12,345.6 in an English story", () => {
    expect(formatNumber(beatIn({ language: "en" }), 12345.6)).toBe("12,345.6");
  });
  it("should print 12345.6 as 12 345,6 in a Polish story", () => {
    expect(formatNumber(beatIn({ language: "pl" }), 12345.6)).toBe("12 345,6");
  });
  it("should pass the digits it is asked for", () => {
    expect(formatNumber(beatIn({ language: "fr" }), 3, { minimumFractionDigits: 1 })).toBe("3,0");
  });
});

describe("a story that names no language", () => {
  it("should take the newsroom's first language", () => {
    expect(localeOf(beatIn({ newsroom: "de, fr" }))).toBe("de");
  });
  it("should take the page's own language when there is no newsroom either", () => {
    expect(localeOf(beatIn({}), "fr")).toBe("fr");
  });
  it("should fall back to English", () => {
    expect(formatNumber(beatIn({}), 12345.6)).toBe("12,345.6");
  });
  it("should fall back to English with no folder at all", () => {
    expect(localeOf(null)).toBe("en");
  });
  it("should put the story's language before the page's own", () => {
    expect(localeOf(beatIn({ language: "pl" }), "fr")).toBe("pl");
  });
  it("should pass over a language tag Intl cannot read", () => {
    expect(localeOf(beatIn({ language: "x_y" }), "fr")).toBe("fr");
  });
});

describe("dates and names in the story's language", () => {
  it("should name a month in French", () => {
    expect(monthName(beatIn({ language: "fr" }), 2)).toBe("mars");
  });
  it("should name a country in German", () => {
    expect(countryName(beatIn({ language: "de" }), "FR")).toBe("Frankreich");
  });
  it("should print a date in English", () => {
    expect(formatDate(beatIn({ language: "en" }), new Date(Date.UTC(2026, 2, 5)), { dateStyle: "long", timeZone: "UTC" })).toBe("March 5, 2026");
  });
});
