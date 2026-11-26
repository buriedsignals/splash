import { describe, expect, it } from "bun:test";
import { readPoints, stageTime, timeModel } from "../craft/_shared/gesture-family-time.mjs";

// sealed2-fr-world-halved (Qwen3.5-9B on Osaurus, 2026-11-26): a name on Africa's 2023 reading said "2023 : 4.06
// children per woman", printed under the end label "Africa 4.06" — the same reading said twice, side by side.
const points = (
  [
    ["World", 1950, 4.852],
    ["World", 2023, 2.25],
    ["Africa", 1950, 6.6],
    ["Africa", 2023, 4.056],
  ] as [string, number, number][]
).map(([series, t, value]) => ({ series, t, value }));
const model = timeModel({ variant: "line", points: readPoints(points), unit: "children per woman" });
const claim = {
  takeaway: "The world's fertility rate more than halved between 1950 and 2023, from 4.85 to 2.25, while Africa's was still 4.06.",
  subject: "the world's fertility rate",
};
const compare = { do: "compare", marks: ["1950 · World", "2023 · World"] };
const staged = (note: string, format = "web") =>
  stageTime({ gestures: [{ do: "highlight", mark: "Africa" }, { do: "name", mark: "2023 · Africa", note }, compare], model, format, claim, repair: true })
    .gestures[1].note;

describe("a note on a line's last reading that only restates its end label", () => {
  it("should be dropped on the web, the ring kept", () => {
    expect(staged("2023 : 4.06 children per woman")).toBeUndefined();
  });

  it("should be dropped on a still", () => {
    expect(staged("4.06 children per woman in 2023", "static")).toBeUndefined();
  });

  it("should keep a note that says more than the reading", () => {
    expect(staged("Still the highest, 4.06")).toBe("Still the highest, 4.06");
  });
});
