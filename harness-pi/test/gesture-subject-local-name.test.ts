import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// gx-cartogram, Qwen3.5-9B live replay (2026-11-23): the storyboard's subject is "la Russie, le plus grand territoire",
// the rows are data.json's English names, and every gesture on Russia was refused as not serving the takeaway.
const BEAT = {
  rows: [
    { name: "Russia", value: 37.5 },
    { name: "Norway", value: 98.6 },
    { name: "United Kingdom", value: 60.2 },
  ],
  family: "length",
  format: "static",
  claim: { takeaway: "Compté par pays, le bas-carbone européen est à 65,1 %", subject: "la Russie, le plus grand territoire" },
};
const on = (mark: string, claim = BEAT.claim) => () => strictly(() => validateGestures({ ...BEAT, claim, gestures: [{ do: "name", mark }] }));

describe("a subject written in the page's language", () => {
  it("should serve the takeaway with a gesture on the country it names", () => {
    expect(on("Russia")).not.toThrow();
  });

  it("should read a multi-word local name", () => {
    expect(on("United Kingdom", { ...BEAT.claim, subject: "le Royaume-Uni" })).not.toThrow();
  });

  it("should still refuse a gesture on a country the subject does not name", () => {
    expect(on("Norway")).toThrow(/does not serve the takeaway/);
  });
});
