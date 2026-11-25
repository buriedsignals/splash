import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed2-wp-rwanda-top (12B, Osaurus, 2026-11-25): the beat copied the journalist's limits into its first form and
// wrote "24 of its 8 seats" where they said 80; a word check reads the two sentences as the same.
const LIMITS = "Lower or single chamber only. Rwanda reserves 24 of its 80 seats for women. A share of seats says nothing about power within parliament.";
const beatDir = () => {
  const root = mkdtempSync(join(tmpdir(), "splash-limits-figures-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "Rwanda leads."\nlimits: "${LIMITS}"\n---\n`);
  return dir;
};

describe("a limits form that restates the journalist's sentence", () => {
  it("should give the journalist's figures back where the beat changed one", () => {
    const beat = { limits: [LIMITS.replace("80", "8"), "Lower or single chamber only."] };
    applyStoryboard(beat, beatDir());
    expect(beat.limits[0]).toBe(LIMITS);
  });

  it("should leave a shorter form that keeps the journalist's figures", () => {
    const beat = { limits: [LIMITS, "Rwanda reserves 24 of its 80 seats for women."] };
    applyStoryboard(beat, beatDir());
    expect(beat.limits[1]).toBe("Rwanda reserves 24 of its 80 seats for women.");
  });
});
