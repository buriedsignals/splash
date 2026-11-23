import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { errorText } from "../craft/_shared/guards.mjs";
// @ts-expect-error untyped kit module
import { GestureRefusal } from "../craft/_shared/gesture-core.mjs";

// gx-cartogram scrolly, Qwen3.5-9B (2026-11-23): outside repair mode the scrolly, web and video kits print a refusal
// through refusing() → errorText, which dropped the refusal's fix: "pull-back leaves the map as the card before left
// it: drop it, or fold its words into that card" reached the student with no card it could write.
describe("a gesture refusal printed outside repair mode", () => {
  it("should carry the value of a set fix", () => {
    const e = new GestureRefusal("gestures[0].marks", "act on every place", { set: { index: 0, field: "marks", value: ["ALB", "AUT"] } });
    expect(errorText(e)).toContain('a value that works: ["ALB","AUT"]');
  });

  it("should carry the folded card and the gesture to drop", () => {
    const e = new GestureRefusal("gestures[2]", "leaves the map unchanged", [{ set: { index: 1, field: "card", value: ["A. B."] } }, { remove: 2 }]);
    expect(errorText(e)).toContain('gestures[1].card = ["A. B."], then drop gestures[2]');
  });

  it("should carry an added gesture", () => {
    const e = new GestureRefusal("gestures", "needs three cards", { add: { at: 2, gesture: { do: "filter", marks: ["Russia"] } } });
    expect(errorText(e)).toContain('"do":"filter"');
  });

  it("should say a removed gesture is to be dropped", () => {
    expect(errorText(new GestureRefusal("gestures[1]", "does not serve the takeaway", { remove: 1 }))).toContain("drop that gesture");
  });

  it("should not repeat a value the message already gives", () => {
    const e = new GestureRefusal("gestures[0].note", 'states 9 — a value that works: "8"', { set: { index: 0, field: "note", value: "8" } });
    expect(errorText(e).match(/a value that works/g)).toHaveLength(1);
  });
});
