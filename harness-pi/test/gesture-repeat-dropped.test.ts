import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// gx-area-and-stacked-area (phase-2 reruns) and gx-beeswarm (2026-11-16): a gesture that repeats an earlier one exactly
// was refused « drop it » and the model sent the same list back until the craft stop. Dropping an exact repeat changes
// nothing in the picture, so the harness drops it itself.
const BEAT = {
  rows: [
    { name: "Hydro", value: 3400 },
    { name: "Wind", value: 2900 },
    { name: "Nuclear", value: 72 },
  ],
  family: "length",
  format: "static",
  claim: { takeaway: "72 reactors against 3 400 dams", subject: "Nuclear" },
};
const TWICE = [{ do: "highlight", marks: ["Nuclear"] }, { do: "highlight", marks: ["Nuclear"] }];

describe("a gesture repeated exactly", () => {
  it("should be dropped by the harness rather than refused", () => {
    expect(() => validateGestures({ ...BEAT, gestures: TWICE })).not.toThrow();
  });

  it("should still carry its fix for a caller that reads refusals", () => {
    let fix: any;
    try { strictly(() => validateGestures({ ...BEAT, gestures: TWICE })); } catch (e: any) { fix = e.fix; }
    expect(fix).toEqual({ remove: 1 });
  });
});
