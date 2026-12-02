import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countryName, monthName } from "../craft/_shared/locale.mjs";
import {
  localNames,
  placeNamesOf,
  regionOf,
} from "../craft/_shared/country-names.mjs";
import { gapLabelFor } from "../craft/_shared/gesture-family-time.mjs";

// U21 (R14): country and month names follow every language the table carries, from Intl, with a small
// table of press forms that wins over Intl's own.
const roots: string[] = [];
function beatIn(language: string) {
  const root = mkdtempSync(join(tmpdir(), "locale-names-"));
  roots.push(root);
  const beat = join(root, "stories", "s", "beats", "1");
  mkdirSync(beat, { recursive: true });
  writeFileSync(
    join(root, "stories", "s", "STORYBOARD.md"),
    `---\nlanguage: ${language}\n---\n\n# Story\n`,
  );
  return beat;
}
afterAll(() =>
  roots.forEach((r) => rmSync(r, { recursive: true, force: true })),
);

describe("a country's name in the story's language", () => {
  it("should name Brazil 'Brazylia' in a Polish story", () => {
    expect(countryName(beatIn("pl"), "BR")).toBe("Brazylia");
  });
  it("should name Brazil 'Βραζιλία' in a Greek story", () => {
    expect(countryName(beatIn("el"), "BR")).toBe("Βραζιλία");
  });
  it("should prefer the press form over Intl's ('DR Congo', not 'Congo - Kinshasa')", () => {
    expect(countryName(beatIn("en"), "CD")).toBe("DR Congo");
  });
  it("should keep Intl's name where no press form is curated", () => {
    expect(countryName(beatIn("en"), "CZ")).toBe("Czechia");
  });
});

describe("a month's name in the story's language", () => {
  it("should name March 'Μάρτιος' in a Greek story", () => {
    expect(monthName(beatIn("el"), 2)).toBe("Μάρτιος");
  });
  it("should give its short form in the short context", () => {
    expect(monthName(beatIn("el"), 2, "short")).toBe("Μάρ");
  });
});

describe("a name written in Polish or Greek, read back", () => {
  it("should resolve 'Brazylia' to BR", () => {
    expect(regionOf("Brazylia")).toBe("BR");
  });
  it("should resolve 'Βραζιλία' to BR", () => {
    expect(regionOf("Βραζιλία")).toBe("BR");
  });
  it("should list the Polish name among Brazil's local names", () => {
    expect(localNames("Brazil")).toContain("Brazylia");
  });
  it("should list the Greek name among a place's page-language names", () => {
    expect(placeNamesOf("Brazil")).toContain("Βραζιλία");
  });
});

describe("a time chart's gap label", () => {
  it("should say 'χωρίς στοιχεία' in a Greek story", () => {
    expect(gapLabelFor("el")).toBe("χωρίς στοιχεία");
  });
  it("should fall back to English for a language the table does not carry", () => {
    expect(gapLabelFor("ja")).toBe("no data");
  });
});
