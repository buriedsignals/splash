import { describe, expect, it } from "bun:test";
import { validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-fr-korea-lowest (Qwen3.5-9B on Osaurus, 2026-11-26): comparison "The next seven lowest in 2023" under a
// subject of three places, and the beat sliced the seven lowest in all — four of the seven compared rows were missing.
const ALL = [
  ["Macao", 0.662],
  ["Hong Kong", 0.717],
  ["South Korea", 0.72],
  ["Saint Barthelemy", 0.801],
  ["Taiwan", 0.87],
  ["Puerto Rico", 0.941],
  ["Singapore", 0.943],
  ["Ukraine", 0.977],
  ["China", 0.999],
  ["Vatican", 1],
].map(([name, value]) => ({ name: name as string, value: value as number }));
const CLAIM = {
  takeaway:
    "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data, all under 0.75 children per woman.",
  subject: "Macao, Hong Kong and South Korea",
  comparison: "The next seven lowest in 2023",
};
const GESTURES = [
  { do: "highlight", marks: ["Macao", "Hong Kong", "South Korea"] },
  { do: "reveal" },
  { do: "pull-back" },
];
const run =
  (rows: object[], claim: object = CLAIM) =>
  () =>
    validateGestures({
      gestures: GESTURES,
      rows,
      family: "length",
      format: "video",
      claim,
    });

describe("rows against a count the comparison names", () => {
  it("should refuse rows short of the subject and the next seven, naming ten", () => {
    expect(run(ALL.slice(0, 7))).toThrow(/at least 10 rows/);
  });

  it("should accept the subject and the next seven", () => {
    expect(run(ALL)).not.toThrow();
  });

  it("should count the others after the subject's own row", () => {
    const claim = {
      takeaway: "Malta had the lowest rate in 2023.",
      subject: "Malta",
      comparison: "les cinq autres pays, tous au-dessus",
    };
    const rows = [{ name: "Malta", value: 1 }, ...ALL.slice(0, 4)];
    expect(run(rows, claim)).toThrow(/at least 6 rows/);
  });

  it("should not read a year or an amount as a count of places", () => {
    const claim = {
      ...CLAIM,
      comparison: "Les quelque 8 900 autres sites, et 2023",
    };
    expect(run(ALL.slice(0, 7), claim)).not.toThrow();
  });
});
