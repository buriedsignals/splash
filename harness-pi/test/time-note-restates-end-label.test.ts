import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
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

// sealed2-wp-world-rise seeded (12B on Osaurus, 2026-11-26): the video printed "World: 27.0%" and "Europe: 32.6%,
// Africa: 24.8%" over the end labels "World 27", "Europe 32.6" and "Africa 24.8" — three readings said twice, the notes
// crowding the labels they repeat.
const rise = timeModel({
  variant: "line",
  unit: "%",
  points: readPoints(
    (
      [
        ["World", 1990, 9.3],
        ["World", 2025, 27.0],
        ["Europe", 1990, 13.5],
        ["Europe", 2025, 32.6],
        ["Africa", 1990, 7.3],
        ["Africa", 2025, 24.8],
      ] as [string, number, number][]
    ).map(([series, t, value]) => ({ series, t, value })),
  ),
});
const riseClaim = {
  takeaway: "The average share of women in the world's parliaments almost tripled between 1990 and 2025, from 9.3 per cent to 27.0 per cent, Europe's reaching 32.6 and Africa's 24.8.",
  subject: "World",
};
const video = (g: object) =>
  stageTime({ gestures: [{ do: "trace", mark: "World" }, g, { do: "pull-back", mark: "World" }], model: rise, format: "video", claim: riseClaim, repair: true }).gestures.find(
    (x: any) => x.do !== "trace" && x.do !== "pull-back",
  )?.note;

describe("a video note that only restates end labels", () => {
  it("should drop a name's note that repeats its end label", () => {
    expect(video({ do: "name", mark: "2025 · World", note: "World: 27.0%" })).toBeUndefined();
  });

  it("should drop a compare's note that repeats both end labels", () => {
    expect(video({ do: "compare", marks: ["2025 · Europe", "2025 · Africa"], note: "Europe: 32.6%, Africa: 24.8%" })).toBeUndefined();
  });

  it("should keep a compare's note on a reading no end label prints", () => {
    expect(video({ do: "compare", marks: ["1990 · World", "2025 · World"], note: "World: 9.3% in 1990, 27.0% in 2025" })).toBe("World: 9.3% in 1990, 27.0% in 2025");
  });

  it("should keep a compare's note that says more than the readings", () => {
    expect(video({ do: "compare", marks: ["2025 · Europe", "2025 · Africa"], note: "Europe still leads Africa: 32.6% and 24.8%" })).toBe("Europe still leads Africa: 32.6% and 24.8%");
  });
});

// The rerun after that fix: the beat's own format stripped ".0", and the compare's note read "27% in 2025 vs 9.3% in
// 1990" beside the end label "World 27.0".
describe("a note's readings printed together", () => {
  it("should print a stripped trailing zero at the other reading's decimals", () => {
    expect(video({ do: "compare", marks: ["2025 · World", "1990 · World"], note: "27% in 2025 vs 9.3% in 1990" })).toBe("27.0% in 2025 vs 9.3% in 1990");
  });

  it("should keep a decimal comma", () => {
    expect(video({ do: "compare", marks: ["2025 · World", "1990 · World"], note: "27 % en 2025 contre 9,3 % en 1990" })).toBe("27,0 % en 2025 contre 9,3 % en 1990");
  });

  it("should not pad a rounded reading into a false one", () => {
    // Asked strictly: a later rule would correct "14.0" to 13.5 under repair and hide the false offer.
    let offered: string | undefined;
    try {
      strictly(() => stageTime({ gestures: [{ do: "trace", mark: "World" }, { do: "compare", marks: ["1990 · Europe", "2025 · World"], note: "14% in 1990, 27.0% in 2025" }, { do: "pull-back", mark: "World" }], model: rise, format: "video", claim: riseClaim }));
    } catch (e: any) {
      offered = e.fix?.set?.value;
    }
    expect(offered ?? "").not.toContain("14.0");
  });

  it("should keep a whole figure that is no reading", () => {
    expect(video({ do: "compare", marks: ["2025 · World", "1990 · World"], note: "9.3% in 1990, 27.0% in 2025: 3 times as much" })).toBe("9.3% in 1990, 27.0% in 2025: 3 times as much");
  });
});
