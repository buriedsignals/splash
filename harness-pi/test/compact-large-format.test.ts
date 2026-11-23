import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { assertLegibleLabels, compactLarge, importBeat } from "../craft/_shared/guards.mjs";

// gx-bump-ranking-over-time (repair replay, 2026-11-22): the beat printed "458 017 860" and the kit refused, asking the
// student to divide by 1e6 — a data-shape refusal. The kit now prints the scale itself, keeping the beat's own words.
const fr = (v: number) => `${v.toLocaleString("fr-FR")} passagers`;
const en = (v: number) => v.toLocaleString("en-US");

describe("a format that prints eight digits or more", () => {
  it("should print millions with the beat's decimal mark and keep its words", () => {
    expect(compactLarge(fr)(458017860).replace(/\s/g, " ")).toBe("458,0 M passagers");
  });
  it("should print billions as Md beside a decimal comma", () => {
    expect(compactLarge(fr)(12289037000).replace(/\s/g, " ")).toBe("12,29 Md passagers");
  });
  it("should print billions as B beside a decimal point", () => {
    expect(compactLarge(en)(12289037000)).toBe("12.29B");
  });
  it("should leave a value under ten million as the beat printed it", () => {
    expect(compactLarge(fr)(9012345)).toBe(fr(9012345));
  });
  it("should then pass the legibility guard", () => {
    expect(() => assertLegibleLabels([458017860, 96012000, 41000000, 22500000], compactLarge(fr))).not.toThrow();
  });
  it("should be applied to the beat's format when the beat is loaded", async () => {
    const here = mkdtempSync(join(tmpdir(), "compact-"));
    writeFileSync(join(here, "beat.mjs"), `export default { title: "x", format: (v) => v.toLocaleString("fr-FR") };\n`);
    const beat = await importBeat(here);
    expect(beat.format(458017860).replace(/\s/g, " ")).toBe("458,0 M");
  });
});
