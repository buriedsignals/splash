import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed3-ob-europe-map (12B on Osaurus, 2026-11-27): an English map printed "Lecture: the color represents a class…",
// the label of the French worked example kept over a translated sentence.
const beatDir = (language: string) => {
  const root = mkdtempSync(join(tmpdir(), "splash-reading-label-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "Romania had the highest share of obese adults in Europe."\nlanguage: ${language}\n---\n`);
  return dir;
};

describe("the label of a reading line", () => {
  it("should set an English map's reading line under the English label", () => {
    const beat = { reading: ["Lecture: the color represents a class, not a specific number."] };
    applyStoryboard(beat, beatDir("en"));
    expect(beat.reading[0]).toBe("Reading: the color represents a class, not a specific number.");
  });

  it("should set a French map's reading line under the French label", () => {
    const beat = { reading: "Reading: la couleur est une classe." };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.reading).toBe("Lecture : la couleur est une classe.");
  });

  it("should leave a reading line that carries no label as written", () => {
    const beat = { reading: ["The color represents a class."] };
    applyStoryboard(beat, beatDir("en"));
    expect(beat.reading[0]).toBe("The color represents a class.");
  });

  it("should leave a reading line already under its language's label as written", () => {
    const beat = { reading: ["Lecture : la couleur est une classe."] };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.reading[0]).toBe("Lecture : la couleur est une classe.");
  });
});
