import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
import {
  readPoints,
  timeModel,
  validateTime,
} from "../craft/_shared/gesture-family-time.mjs";

// sealed2-wp-world-rise (Qwen3.5-9B on Osaurus, 2026-11-26): the beat drew shares on a 0–1 scale and printed them ×100.
// A compare of Europe's and Africa's 2025 readings said "Europe at 31.8%, Africa at 24.8%". 31.8 passed as Europe's
// lead over Africa in per cent, and 24.8 — Africa's own reading — was rewritten as 24.1, Africa's gap below Europe:
// two false figures printed beside the end labels "Europe 32.6" and "Africa 24.8".
const points = (
  [
    ["World", 1990, 0.093],
    ["World", 2025, 0.27],
    ["Europe", 1990, 0.135],
    ["Europe", 2025, 0.3263],
    ["Africa", 1990, 0.073],
    ["Africa", 2025, 0.2475],
  ] as [string, number, number][]
).map(([series, t, value]) => ({ series, t, value }));
const model = timeModel({ variant: "line", points: readPoints(points) });
const claim = {
  takeaway:
    "The average share of women in the world's parliaments almost tripled between 1990 and 2025, from 9.3 per cent to 27.0 per cent, Europe's reaching 32.6 and Africa's 24.8.",
  subject: "World",
  versus: "Europe",
};
const staged = (note: string) =>
  strictly(() =>
    validateTime({
      gestures: [
        { do: "reveal", mark: "World" },
        { do: "compare", marks: ["2025 · Europe", "2025 · Africa"], note },
        { do: "pull-back", mark: "World" },
      ],
      model,
      format: "video",
      claim,
    }),
  );
const offered = (note: string) => {
  try {
    staged(note);
    return note;
  } catch (e: any) {
    return e.fix?.set?.value;
  }
};

describe("a figure a note sets beside a series' name", () => {
  it("should be offered that series' reading", () => {
    expect(offered("2025: Europe at 31.8%, Africa at 24.8%")).toBe(
      "2025: Europe at 32.6%, Africa at 24.8%",
    );
  });

  it("should accept both readings stated right", () => {
    expect(() =>
      staged("2025: Europe at 32.6%, Africa at 24.8%"),
    ).not.toThrow();
  });

  it("should read a figure followed by 'above' as a lead, not a reading", () => {
    expect(() => staged("Europe 31.8% above Africa")).not.toThrow();
  });

  // The 12B rerun's own wording: both readings listed after the second name, in the marks' order.
  it("should accept a list of both readings after a colon", () => {
    expect(() => staged("Europe still leads Africa: 32.6% and 24.8%")).not.toThrow();
  });

  it("should still accept a lead the compare draws", () => {
    expect(() => staged("Europe ahead of Africa by 31.8%")).not.toThrow();
  });
});
