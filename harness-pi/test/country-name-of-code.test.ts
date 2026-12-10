// sealed6-syria-refugees-flow (qwen3.5-9b, 2026-12-10): the scrolly flow kit's worked example named every country from a
// closed table that threw on any code it lacked ("has no French name in this beat"); the model copied the pattern with
// its own table, which lacked Sudan, and the beat refused "SDN has no English name" through two sessions. A country's
// name comes from its code, in the story's language; an example's table only overrides it.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Glob } from "bun";
import { countryNameOf } from "../craft/_shared/locale.mjs";

function beatIn(language: string) {
  const story = mkdtempSync(join(tmpdir(), "splash-name-of-"));
  writeFileSync(join(story, "STORYBOARD.md"), `---\nlanguage: ${language}\n---\n`);
  const here = join(story, "beats", "1");
  mkdirSync(here, { recursive: true });
  return here;
}

describe("a country's name from its ISO alpha-3 code", () => {
  it("should be Intl's name in an English story", () => {
    expect(countryNameOf(beatIn("en"), "SDN")).toBe("Sudan");
  });
  it("should be said in the story's language", () => {
    expect(countryNameOf(beatIn("fr"), "DEU")).toBe("Allemagne");
  });
  it("should take the press form over Intl's", () => {
    expect(countryNameOf(beatIn("fr"), "COD")).toBe("RD Congo");
  });
  it("should be undefined for a code that is no country", () => {
    expect(countryNameOf(beatIn("en"), "ZZZ")).toBeUndefined();
  });
});

describe("a worked example", () => {
  it("should not refuse a country its own name table lacks", () => {
    const root = join(import.meta.dir, "../craft");
    const closed = [...new Glob("**/beat.example.mjs").scanSync(root)].filter((f) =>
      /if \(!NAMES\[[^\]]+\]\) throw new Error\(`[^`]*has no \w+ name/.test(readFileSync(join(root, f), "utf8")),
    );
    expect(closed).toEqual([]);
  });
});

describe("a country renamed or split since its old code", () => {
  it("should be named by its current code, not a withdrawn one", () => {
    const here = beatIn("en");
    expect(["DEU", "RUS", "SRB", "VNM"].map((c) => countryNameOf(here, c))).toEqual(["Germany", "Russia", "Serbia", "Vietnam"]);
  });
});
