import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed2-wp-half-seats (Qwen3.5-9B on Osaurus, 2026-11-26): an English scrolly closed on the journalist's limits
// followed by the beat's own "Lecture : estimation de VDEM pour 2025. Les chiffres sont des pourcentages…".
const LIMITS = "Lower or single chamber only. In the United Arab Emirates half the Federal National Council seats go to women by decree, and the council is advisory.";
const FRENCH = "Lecture : estimation de VDEM pour 2025. Les chiffres sont des pourcentages de sièges occupés par des femmes dans les chambres législatives.";
const beatDir = () => {
  const root = mkdtempSync(join(tmpdir(), "splash-limits-language-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "Six countries had women in at least half the seats of their parliament in 2025."\nlimits: "${LIMITS}"\nlanguage: en\n---\n`);
  return dir;
};

describe("a limits form in another language than the story's", () => {
  it("should print the journalist's limits without the beat's sentences in another language", () => {
    const beat = { limits: FRENCH };
    applyStoryboard(beat, beatDir());
    expect(beat.limits).toBe(LIMITS);
  });

  it("should keep the beat's sentences in the story's language", () => {
    const beat = { limits: "The estimate is the expert-coded V-Dem figure for 2025." };
    applyStoryboard(beat, beatDir());
    expect(beat.limits).toBe(`${LIMITS} The estimate is the expert-coded V-Dem figure for 2025.`);
  });

  it("should drop the worked example's French label from an English sentence", () => {
    const beat = { limits: "Lecture : Estimates from V-Dem based on seat counts." };
    applyStoryboard(beat, beatDir());
    expect(beat.limits).toBe(`${LIMITS} Estimates from V-Dem based on seat counts.`);
  });

  it("should restore a sentence of the journalist's limits the beat left out when it copied another", () => {
    const beat = { limits: "Figures are estimates of women's share of parliamentary seats in 2025. In the United Arab Emirates half the Federal National Council seats go to women by decree, and the council is advisory." };
    applyStoryboard(beat, beatDir());
    expect(beat.limits).toStartWith("Lower or single chamber only.");
  });
});
