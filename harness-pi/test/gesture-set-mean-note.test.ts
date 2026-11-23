import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// gx-cartogram, Qwen3.5-9B live replay (2026-11-23): told to "act on the set in ONE gesture whose note states one of its
// figures (65.1)", the student highlighted every country with "Moyenne par pays : 65,1 %" — and was refused, "the drawn
// rows give 64,9", the one country nearest. The set's figure is its mean; a highlight on several rows states it.
const BEAT = {
  rows: [
    { name: "ALB", value: 50 },
    { name: "AUT", value: 64.9 },
    { name: "BEL", value: 80 },
    { name: "BGR", value: 65.4 },
  ],
  family: "length",
  format: "static",
  claim: { takeaway: "Compté par pays, le bas-carbone européen est à 65,1 %" },
};
const highlight = (note: string) => () =>
  strictly(() => validateGestures({ ...BEAT, gestures: [{ do: "highlight", marks: ["ALB", "AUT", "BEL", "BGR"], note }] }));

describe("a highlight on a set of rows", () => {
  it("should accept a note stating the set's mean", () => {
    expect(highlight("Moyenne par pays : 65,1 %")).not.toThrow();
  });

  it("should accept the set's mean written without a percent sign", () => {
    expect(highlight("Moyenne par pays : 65,1")).not.toThrow();
  });

  it("should still refuse a figure neither a row nor the mean holds", () => {
    expect(highlight("Moyenne par pays : 70,2 %")).toThrow(/70,2/);
  });
});

// gx-cartogram scrolly, Qwen3.5-9B replay of the 2026-11-15 seed (2026-11-23): a highlight on Russia alone noted
// "Moyenne par pays : 65,1 %", and the fix offered "Moyenne par pays : 35,9 %" — Russia's value under the word mean, a
// false sentence the student rightly would not write, five renders running. The note states the mean of every row:
// the highlight is what is too narrow.
describe("a highlight on one row noting the mean of every row", () => {
  const refusal = (() => {
    try {
      strictly(() => validateGestures({ ...BEAT, gestures: [{ do: "highlight", marks: ["BEL"], note: "Moyenne par pays : 65,1 %" }] }));
    } catch (e) {
      return e as any;
    }
  })();

  it("should widen the highlight to every row", () => {
    expect(refusal?.fix?.set).toEqual({ index: 0, field: "marks", value: ["ALB", "AUT", "BEL", "BGR"] });
  });
});
