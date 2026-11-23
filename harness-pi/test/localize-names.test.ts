import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localizeNames } from "../src/tools/run.ts";

// gx-bump-ranking-over-time, gx-beeswarm, gx-dot-strip (2026-11-21 repair replay): 10 of 63 professor repairs only
// swapped the source's name column for the analyst's <column>_<lang> one. The harness knows that value: it does it.
const story = (language: string, beat: string) => {
  const root = mkdtempSync(join(tmpdir(), "splash-names-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: ${language}\n---\n`);
  writeFileSync(
    join(dir, "data.json"),
    JSON.stringify({
      columns: [{ name: "Entity" }, { name: "Code" }, { name: "Value" }, { name: "Entity_fr" }],
      rows: [["India", "IND", 1, "Inde"], ["China", "CHN", 2, "Chine"], ["Peru", "PER", 3, "Peru"]],
    }),
  );
  writeFileSync(join(dir, "beat.mjs"), beat);
  return dir;
};
const beat = 'const E = col("Entity");\nconst india = rows.find((r) => r[E] === "India");\nexport default { title: `India leads`, alt: "Peru" };\n';

describe("names read from the source's column on a non-English page", () => {
  it("should read the page-language column instead", () => {
    const dir = story("fr", beat);
    localizeNames(dir);
    expect(readFileSync(join(dir, "beat.mjs"), "utf8")).toContain('col("Entity_fr")');
  });

  it("should translate a quoted source name the beat looks rows up by", () => {
    const dir = story("fr", beat);
    localizeNames(dir);
    expect(readFileSync(join(dir, "beat.mjs"), "utf8")).toContain('=== "Inde"');
  });

  it("should translate a bare object key the beat looks rows up by", () => {
    const dir = story("fr", `${beat}const ARTICLED = { India: "l’Inde", China: "la Chine" };\n`);
    localizeNames(dir);
    expect(readFileSync(join(dir, "beat.mjs"), "utf8")).toContain("{ Inde: \"l’Inde\", Chine: \"la Chine\" }");
  });

  it("should leave words inside a sentence alone", () => {
    const dir = story("fr", beat);
    localizeNames(dir);
    expect(readFileSync(join(dir, "beat.mjs"), "utf8")).toContain("`India leads`");
  });

  it("should say what it changed", () => {
    expect(localizeNames(story("fr", beat))).toMatch(/Entity_fr/);
  });

  it("should leave an English page alone", () => {
    expect(localizeNames(story("en", beat))).toBe("");
  });

  it("should leave a beat that already reads the page-language column", () => {
    expect(localizeNames(story("fr", 'const E = col("Entity_fr"), C = col("Entity");\n'))).toBe("");
  });
});
