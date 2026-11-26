import { describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// scene.mjs runs flat in a beat, the shared scheduler copied beside it: load it the same way.
const flat = mkdtempSync(join(tmpdir(), "splash-bar-scene-"));
cpSync(join(import.meta.dirname, "..", "craft", "_shared"), flat, { recursive: true });
cpSync(join(import.meta.dirname, "..", "craft", "video", "bar-and-column.gestures", "scene.mjs"), join(flat, "scene.mjs"));
const { sceneAt } = await import(join(flat, "scene.mjs"));

// sealed2-fr-korea-lowest (Qwen3.5-9B on Osaurus, 2026-11-26): the dashed reference rule at 0.75 ran through the
// counts 0.720 and 0.717 standing just past their bars, between the "0" and the ".".
const L = {
  valueLeft: 0,
  span: 1000,
  plotTop: 0,
  plotBottom: 200,
  pitch: 100,
  barTop: 20,
  barH: 60,
  gap: 10,
  nameDy: 50,
  countShift: 0,
  content: { left: 0, right: 1200 },
};
const STATE = {
  lo: 0,
  hi: 1,
  grown: 1,
  ink: 1,
  release: 0,
  title: 0,
  furniture: 1,
  source: 0,
  g0: 1,
  slot0: 0,
  slot1: 1,
  accent0: 0,
  accent1: 0,
  ring0: 0,
  ring1: 0,
  back0: 0,
  back1: 0,
};
const props = {
  states: Array.from({ length: 6 }, () => STATE),
  windows: {},
  timing: {},
  linear: [],
  layout: L,
  frame: { width: 1200, height: 200 },
  hasReveal: false,
  rows: [
    { key: "South Korea", value: 0.72, rank: 0, count: { width: 60 } },
    { key: "Taiwan", value: 0.3, rank: 1, count: { width: 60 } },
  ],
  plan: [{ index: 0, do: "reference", field: "g0", value: 0.75 }],
  notes: [],
  captions: [],
  bracketLabels: [],
};

describe("a reference rule beside the counts", () => {
  const scene = sceneAt(props, 0);
  const rule = scene.rules[0];
  const covers = (top: number, bottom: number) =>
    rule.segments.some(([a, b]: number[]) => a < bottom && b > top);

  it("should break where a count stands across it", () => {
    const row = scene.rows[0];
    expect(covers(row.barY, row.barY + L.barH)).toBe(false);
  });

  it("should run on beside a count standing clear of it", () => {
    const row = scene.rows[1];
    expect(
      rule.segments.some(
        ([a, b]: number[]) => a <= row.barY && b >= row.barY + L.barH,
      ),
    ).toBe(true);
  });
});
