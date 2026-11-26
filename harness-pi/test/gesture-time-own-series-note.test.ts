import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
import {
  readPoints,
  timeModel,
  validateTime,
} from "../craft/_shared/gesture-family-time.mjs";

// sealed2-fr-world-halved (Qwen3.5-9B on Osaurus, 2026-11-26): an annotate on World's 2023 reading said
// "4.852 → 2.25 (halved)", World's own 1950 and 2023, and the harness rewrote 4.852 as 4.056 — Africa's 2023 reading,
// a false figure printed on World's line. Then a rule at 4.06 (Africa's 4.056, rounded) was refused as "a figure of
// another column" because some country in data.json held exactly 4.06.
const points = (
  [
    ["World", 1950, 4.852],
    ["World", 2023, 2.25],
    ["Africa", 1950, 6.6],
    ["Africa", 2023, 4.056],
    ["Asia", 1950, 5.8],
    ["Asia", 2023, 1.9],
  ] as [string, number, number][]
).map(([series, t, value]) => ({ series, t, value }));
const model = timeModel({ variant: "line", points: readPoints(points) });
const claim = {
  takeaway:
    "The world's fertility rate more than halved between 1950 and 2023, from 4.85 to 2.25 children per woman, while Africa's was still 4.06.",
  subject: "the world's fertility rate",
  facts: { Niger: [2001, 4.06], World: [1950, 4.852, 2023, 2.25] },
};
const stage = (gestures: object[]) => () =>
  strictly(() => validateTime({ gestures, model, format: "web", claim }));
const compare = { do: "compare", marks: ["2023 · World", "1950 · World"] };

describe("a note on a line stating its own series' other reading", () => {
  it("should accept World's 1950 reading beside its 2023 one", () => {
    expect(
      stage([
        { do: "annotate", mark: "2023 · World", note: "4.852 → 2.25 (halved)" },
        compare,
      ]),
    ).not.toThrow();
  });

  it("should still refuse a figure no World reading gives", () => {
    expect(
      stage([
        { do: "annotate", mark: "2023 · World", note: "5.1 → 2.25 (halved)" },
        compare,
      ]),
    ).toThrow();
  });
});

describe("a rule at a drawn reading, rounded", () => {
  it("should accept 4.06 where Africa reads 4.056", () => {
    expect(
      stage([
        { do: "reference", value: 4.06, note: "Africa, 4.06 in 2023" },
        compare,
      ]),
    ).not.toThrow();
  });
});
