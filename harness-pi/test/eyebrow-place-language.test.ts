import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";
import { placeNameIn } from "../craft/_shared/country-names.mjs";

// sealed3-ur-china-india (Qwen3.5-9B on Osaurus, 2026-11-27): an English chart's eyebrow read "Urbanisation · Monde",
// the place of the French worked example's eyebrow.
const beatDir = (language: string) => {
  const root = mkdtempSync(join(tmpdir(), "splash-eyebrow-place-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "In 1950 India was more urban than China."\nlanguage: ${language}\n---\n`);
  return dir;
};

describe("a place name in another language than the story's", () => {
  it("should name the world in English", () => {
    expect(placeNameIn("Monde", "en")).toBe("World");
  });

  it("should name Switzerland in English", () => {
    expect(placeNameIn("Suisse", "en")).toBe("Switzerland");
  });

  it("should name Germany in French", () => {
    expect(placeNameIn("Germany", "fr")).toBe("Allemagne");
  });

  it("should leave a word that names no place", () => {
    expect(placeNameIn("Urbanisation", "en")).toBeUndefined();
  });
});

describe("the place of an eyebrow", () => {
  it("should print an English chart's eyebrow place in English", () => {
    const beat = { eyebrow: "Urbanisation · Monde" };
    applyStoryboard(beat, beatDir("en"));
    expect(beat.eyebrow).toBe("Urbanisation · World");
  });

  it("should keep the eyebrow's capitals", () => {
    const beat = { eyebrow: "CLIMAT · AFRIQUE" };
    applyStoryboard(beat, beatDir("en"));
    expect(beat.eyebrow.endsWith("· AFRICA")).toBe(true);
  });

  it("should leave a place already in the story's language", () => {
    const beat = { eyebrow: "Énergie · Europe" };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.eyebrow).toBe("Énergie · Europe");
  });
});
