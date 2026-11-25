// sealed2-fr-korea-lowest run i (12B, Osaurus, 2026-11-25): the core dropped a repeated filter itself (a safe fix),
// then refused the pull-back's note as gestures[1] — its index in the list WITHOUT the dropped filter. The kit's repair
// loop applied that fix to the beat's own list, where gestures[1] was the repeated filter: the note it was told to drop
// was never dropped, and the loop ran its twelve steps on the same refusal.
// The same run: a note listing seven false rates ("0.71, 0.71, 0.72, 0.72, 0.74, 0.75, 0.75" for rows at 0.80–1.00)
// was repaired figure by figure into the nearest drawn rate, 0.72, until it printed five 0.72s, still false.
import { describe, expect, it } from "bun:test";
import { applyFix, GestureRefusal, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

const ROWS = [
  ["Macao", 0.662], ["Hong Kong", 0.717], ["South Korea", 0.72], ["Saint Barthelemy", 0.801], ["Taiwan", 0.87],
  ["Puerto Rico", 0.941], ["Singapore", 0.943], ["Ukraine", 0.977], ["China", 0.999], ["Vatican", 1], ["Niger", 6.061],
].map(([name, value]) => ({ name: name as string, value: value as number }));
const TEN = ROWS.slice(0, 10).map((r) => r.name);
const CLAIM = {
  takeaway: "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data, all under 0.75 children per woman; South Korea's was 4.46 in 1970.",
  unit: "children per woman",
};
const validate = (gestures: object[]) => validateGestures({ gestures, rows: ROWS, family: "length", format: "video", claim: CLAIM });

describe("a refusal after the core dropped a repeated gesture", () => {
  it("should carry a fix that, applied to the beat's own list, reaches an accepted list", () => {
    let gestures: object[] = [
      { do: "filter", marks: TEN, note: "Lowest fertility rates in 2023" },
      { do: "filter", marks: TEN },
      { do: "pull-back", note: "South Korea's rate was 4.46 in 1970" },
    ];
    let accepted = false;
    for (let step = 0; step < 4 && !accepted; step++) {
      try {
        validate(gestures);
        accepted = true;
      } catch (error) {
        if (!(error instanceof GestureRefusal)) throw error;
        gestures = applyFix(gestures, error.fix);
      }
    }
    expect(accepted).toBe(true);
  });
});

describe("a note listing figures, one of them false", () => {
  const refusal = (note: string): GestureRefusal | undefined => {
    try {
      strictly(() => validate([{ do: "highlight", marks: TEN.slice(0, 3) }, { do: "filter", marks: TEN, note }, { do: "pull-back" }]));
    } catch (error) {
      if (error instanceof GestureRefusal) return error;
      throw error;
    }
  };
  it("should drop the note instead of printing a figure another of its figures already reads", () => {
    const e = refusal("The next 7 lowest are 0.71, 0.71, 0.72, 0.72, 0.74, 0.75, 0.75");
    expect(e?.fix).toEqual({ set: { index: 1, field: "note", value: undefined } });
  });
  it("should still offer the drawn figure for a single figure off by rounding", () => {
    let e: GestureRefusal | undefined;
    try {
      strictly(() => validate([{ do: "highlight", marks: TEN.slice(0, 3) }, { do: "highlight", mark: "Taiwan", note: "Taiwan stands at 0.91" }, { do: "pull-back" }]));
    } catch (error) {
      if (error instanceof GestureRefusal) e = error;
    }
    expect((e?.fix as { set: { value?: string } })?.set?.value).toBe("Taiwan stands at 0.87");
  });
});

describe("the text a runner prints for a fix that carries the core's own steps first", () => {
  it("should still give the value that works, the last step's", async () => {
    const { refusalText } = await import("../craft/_shared/gesture-family-units.mjs");
    const error = new GestureRefusal("gestures[1].note", "states 4.46", [{ remove: 1 }, { set: { index: 1, field: "note", value: "Under 0.75" } }]);
    expect(refusalText(error)).toContain('a value that works: "Under 0.75"');
  });
});
