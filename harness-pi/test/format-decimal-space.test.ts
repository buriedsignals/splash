import { describe, expect, it } from "bun:test";
import { assertLegibleLabels } from "../craft/_shared/guards.mjs";

// sealed2-wp-world-rise (12B, Osaurus, 2026-11-25): format() ended in .replace(/\./g, " "), and the video printed
// "World 27 0" and an axis of "40 0" under a title stating 27.0.
const values = [9.312, 12.4, 24.8, 27.00119, 32.6];
const refusal = (format: (v: number) => string) => {
  try {
    assertLegibleLabels(values, format);
  } catch (error) {
    return (error as Error).message;
  }
};

describe("a format whose decimal mark is a space", () => {
  it("should refuse 9 3 and give the figure with its point", () => {
    expect(refusal((v) => v.toFixed(1).replace(".", " "))).toContain('Print "9.3"');
  });

  it("should accept a French decimal comma", () => {
    expect(refusal((v) => v.toLocaleString("fr-FR", { minimumFractionDigits: 1 }))).toBeUndefined();
  });

  it("should accept a space that groups thousands", () => {
    expect(refusal((v) => (v * 1000).toLocaleString("fr-FR"))).toBeUndefined();
  });
});
