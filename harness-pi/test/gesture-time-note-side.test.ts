import { describe, expect, it } from "bun:test";
import { noteBelow } from "../craft/_shared/gesture-time-notes.mjs";

// sealed2-fr-world-halved (12B, 2026-11-24): "Start: 4.85" sat above its point while the World line rose right
// under it, and the note's ground hid that stretch of line. Screen y grows downward.
const at = { x: 0, y: 100 };
describe("which side of its point a note sits on", () => {
  it("should go below when the line rises inside the note's span", () => {
    expect(noteBelow([{ x: 0, y: 100 }, { x: 40, y: 80 }, { x: 80, y: 70 }], at, 100, true)).toBe(true);
  });
  it("should stay above when the line falls inside the note's span", () => {
    expect(noteBelow([{ x: 0, y: 100 }, { x: 40, y: 120 }, { x: 80, y: 130 }], at, 100, true)).toBe(false);
  });
  it("should read the span on the left for a note that hangs left", () => {
    expect(noteBelow([{ x: -80, y: 60 }, { x: 0, y: 100 }, { x: 80, y: 140 }], at, 100, false)).toBe(true);
  });
  it("should ignore the line beyond the note's span", () => {
    expect(noteBelow([{ x: 0, y: 100 }, { x: 40, y: 110 }, { x: 300, y: 10 }], at, 100, true)).toBe(false);
  });
});
