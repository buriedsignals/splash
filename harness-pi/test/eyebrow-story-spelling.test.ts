import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed2-wp-world-rise seeded (12B on Osaurus, 2026-11-26): an English video's eyebrow read "PARLEMENT" — the story's
// own "parliaments" in French, one word, too short for any function-word reading of its language.
const ENGLISH = "The average share of women in the world's parliaments almost tripled between 1990 and 2025.";
const beatDir = (language = "en", takeaway = ENGLISH) => {
  const root = mkdtempSync(join(tmpdir(), "splash-eyebrow-spelling-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "${takeaway}"\nlanguage: ${language}\n---\n`);
  return dir;
};
const eyebrow = (text: string, language?: string, takeaway?: string) => {
  const beat = { eyebrow: text, title: "Women hold 27 per cent of seats." };
  applyStoryboard(beat, beatDir(language, takeaway));
  return beat.eyebrow;
};

describe("an eyebrow word spelt as another language spells the story's word", () => {
  it("should take the story's spelling", () => {
    expect(eyebrow("Parlement")).toBe("Parliament");
  });

  it("should keep the eyebrow's case", () => {
    expect(eyebrow("PARLEMENT · 2025")).toBe("PARLIAMENT · 2025");
  });

  it("should keep an English inflection of the story's word", () => {
    expect(eyebrow("Parliament")).toBe("Parliament");
  });

  // The kept runs' own eyebrows: a word ending otherwise is the story's word inflected, or another word.
  it("should keep a word that ends otherwise than the story's", () => {
    expect(eyebrow("Emissions by country", "en", "Emissions counted by the agency rose.")).toBe("Emissions by country");
  });

  it("should keep a word the story does not spell near", () => {
    expect(eyebrow("Politics")).toBe("Politics");
  });

  it("should keep a French story's French eyebrow", () => {
    expect(eyebrow("Parlement", "fr", "La part moyenne des femmes dans les parlements du monde a presque triplé.")).toBe("Parlement");
  });
});
