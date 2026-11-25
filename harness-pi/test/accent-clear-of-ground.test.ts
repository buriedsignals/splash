import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { guardColour } from "../../shared/design-base/index.mjs";
import { plateGrounds, plateTints } from "../../shared/map-beat/tints.mjs";
import { accentClearOfGround } from "../craft/_shared/accent-clear-of-ground.mjs";

// sealed2-fr-europe-lowest (Qwen3.5-9B on Osaurus, 2026-11-25): the newsroom's teal #0B7A75 sits 30° from the
// filed water blue, so every map kit refused the beat with no value that works — while the same newsroom
// had recorded #C1440E beside it.
const direction = { ground: "#FFFFFF", accent: "#0B7A75" };
const tints = plateTints(direction);
const check = (d: { accent: string; ground: string }) =>
  guardColour(d, plateGrounds(tints, { land: true, water: true }));

describe("an accent clear of the ground it sits on", () => {
  it("should keep the direction's accent when it clears the plate", () => {
    const red = { ground: "#FFFFFF", accent: "#B3261E" };
    expect(accentClearOfGround(red, ["#B3261E", "#C1440E"], check).direction.accent).toBe("#B3261E");
  });

  it("should take the newsroom's next recorded accent when the brand colour shares the water's hue", () => {
    expect(accentClearOfGround(direction, ["#0B7A75", "#1F6FB2", "#C1440E"], check).direction.accent).toBe("#C1440E");
  });

  it("should say which accent it set aside and why", () => {
    expect(accentClearOfGround(direction, ["#0B7A75", "#C1440E"], check).note).toMatch(/#0B7A75.*#C1440E/);
  });

  it("should leave the refusal standing when no recorded accent clears it", () => {
    expect(accentClearOfGround(direction, ["#0B7A75", "#1F6FB2"], check).problems.length).toBeGreaterThan(0);
  });

  it("should keep every other field of the direction", () => {
    const full = { ...direction, pad: 52 };
    expect(accentClearOfGround(full, ["#C1440E"], check).direction.pad).toBe(52);
  });

  const KITS = [
    "video/locator.gestures",
    "video/proportional-symbol-symbol-bubble-map.gestures",
    "web/locator.gestures",
    "web/proportional-symbol-symbol-bubble-map.gestures",
    "static/locator.gestures",
    "static/locator",
    "static/proportional-symbol-symbol-bubble-map",
    "static/proportional-symbol-symbol-bubble-map.gestures",
    "scrolly/locator.gestures",
    "scrolly/proportional-symbol-symbol-bubble-map.gestures",
  ];
  for (const kit of KITS) {
    it(`should carry the beat's colour through the house accents in ${kit}`, () => {
      const src = readFileSync(join(import.meta.dirname, "../craft", kit, "render-beat.mjs"), "utf8");
      expect(src).toMatch(/accentClearOfGround\(picked, houseAccentsAt\(HERE, readPalette\), \(d\) => guardColour\(d,[\s\S]*?picked = carried\.direction;/);
    });
  }
});
