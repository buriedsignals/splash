import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { numberFormat } from "../craft/_shared/number-format.mjs";

// sealed2-fr-korea-lowest seeded (12B on Osaurus, 2026-11-26): the beat asked decimals: 2, the drawn bars 0.717 and 0.720
// both printed "0.72", and the video kit refused its own render ("10 different values as only 7 labels") after the
// session's last turn — the never-fail repair could not help, and the run shipped nothing.
const drawn = [0.662, 0.717, 0.72, 0.801, 0.87, 0.941, 0.943, 0.977, 0.999];

describe("decimals asked in beat.mjs that tie the drawn bars", () => {
  it("should be raised until the drawn values read apart", () => {
    expect(numberFormat({ lang: "en", max: 1, decimals: 2, values: drawn }).decimals).toBe(3);
  });

  it("should be kept when they already read apart", () => {
    expect(numberFormat({ lang: "en", max: 1, decimals: 3, values: [0.5, 0.75] }).decimals).toBe(3);
  });

  it("should never be lowered", () => {
    expect(numberFormat({ lang: "en", max: 10, decimals: 2, values: [1, 5] }).decimals).toBe(2);
  });

  it("should be re-chosen over the drawn bars in the video kit even when beat.mjs sets them", () => {
    const src = readFileSync(new URL("../craft/video/bar-and-column.gestures/render-beat.mjs", import.meta.url), "utf8");
    expect(src).toMatch(/decimals: beat\.decimals, decimal: beat\.decimal, values: built\.props\.rows/);
  });
});
