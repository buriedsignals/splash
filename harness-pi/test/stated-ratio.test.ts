import { describe, expect, it } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed2-wp-rwanda-top seeded (Qwen3.5-9B on Osaurus, 2026-11-26): the beat's limits said "Rwanda's 63.8 % is 1.3 times
// Cuba's 55.7 %" — 63.8 / 55.7 is 1.15 — and the plate printed it; nothing checks a ratio outside a compare note.
const here = () => mkdtempSync(join(tmpdir(), "stated-ratio-"));
const limitsOf = (text: string) => {
  const beat: any = { title: "t", limits: [text], source: "s", rows: [] };
  applyStoryboard(beat, here());
  return beat.limits[0];
};

describe("a ratio the beat's own text states", () => {
  it("should restate a ratio its two figures do not hold", () => {
    expect(limitsOf("Rwanda's 63.8 % is 1.3 times Cuba's 55.7 %.")).toBe("Rwanda's 63.8 % is 1.1 times Cuba's 55.7 %.");
  });

  it("should keep a ratio its figures hold, at the places it is written", () => {
    const said = "Rwanda's 63.8 % is 1.3 times Cuba's 55.7 % and 1.16 times Nicaragua's 55.0 %.";
    expect(limitsOf(said)).toContain("1.16 times Nicaragua's");
  });

  it("should keep a ratio that a later figure of the sentence holds", () => {
    const said = "Rwanda's 63.8 % leads, and Cuba's 55.7 % is 1.01 times Nicaragua's 55.0 %.";
    expect(limitsOf(said)).toBe(said);
  });

  it("should keep a ratio below one its figures hold", () => {
    const said = "Cuba's 55.7 % is 0.87 times Rwanda's 63.8 %.";
    expect(limitsOf(said)).toBe(said);
  });

  it("should restate a ratio below one as one below one", () => {
    expect(limitsOf("Cuba's 55.7 % is 0.5 times Rwanda's 63.8 %.")).toBe("Cuba's 55.7 % is 0.9 times Rwanda's 63.8 %.");
  });

  it("should restate a ratio in a beat's limits given as one sentence", () => {
    const beat: any = { title: "t", limits: "Rwanda's 63.8 % is 1.3 times Cuba's 55.7 %.", source: "s", rows: [] };
    applyStoryboard(beat, here());
    expect(beat.limits).toContain("1.1 times");
  });

  it("should not take a year for the figure a ratio divides", () => {
    expect(limitsOf("In 2025 Rwanda's 63.8 % was 1.3 times Cuba's 55.7 %.")).toBe("In 2025 Rwanda's 63.8 % was 1.1 times Cuba's 55.7 %.");
  });

  it("should read a French ratio with a decimal comma", () => {
    expect(limitsOf("Le Rwanda, à 63,8 %, compte 1,3 fois la part de Cuba, 55,7 %.")).toContain("1,1 fois");
  });

  it("should restate a wrong ratio in the title", () => {
    const beat: any = { title: ["Rwanda's 63.8 % was 2 times Cuba's 55.7 %"], limits: ["x"], source: "s", rows: [] };
    applyStoryboard(beat, here());
    expect(beat.title[0]).toBe("Rwanda's 63.8 % was 1.1 times Cuba's 55.7 %");
  });
});
