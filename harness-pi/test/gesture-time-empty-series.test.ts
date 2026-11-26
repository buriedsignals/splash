import { describe, expect, it } from "bun:test";
import { readPoints, stageTime, timeModel } from "../craft/_shared/gesture-family-time.mjs";

// sealed2-fr-france-italie run on Osaurus (Qwen3.5-9B, 2026-11-26): beat.mjs built Italy's points by filtering the
// English entity column on "Italie", kept none, and every mark on "2023 · Italie" drew the fix "2023 · France" — then
// "the compare names the same row twice", and the craft stopped on the same failure three times.
const points = readPoints(
  [1979, 2000, 2023].map((t, i) => ({ series: "France", t, value: [1.86, 1.89, 1.64][i] })),
);
const claim = {
  takeaway: "Depuis 1979, la France a chaque année un taux de fécondité supérieur à celui de l'Italie : 1,64 enfant par femme en 2023, contre 1,20.",
  subject: "La France",
};
const stage = (gestures: any[], said = claim) =>
  stageTime({ gestures, model: timeModel({ variant: "line", points }), format: "scrolly", claim: said, repair: true });
// A takeaway naming no other country, so the mark alone carries the empty series.
const own = { takeaway: "La France a eu 1,64 enfant par femme en 2023.", subject: "La France" };

describe("a mark on a series the beat drew no point of", () => {
  it("should name the empty series and the code that builds it, not offer another series' row", () => {
    expect(() => stage([{ do: "compare", marks: ["2023 · France", "2023 · Italie"], card: "En 2023 : 1,64 contre 1,20." }], own)).toThrow(
      /no drawn point belongs to the series "Italie".*only France/,
    );
  });

  it("should still correct a misspelt series to the drawn one", () => {
    expect(stage([{ do: "highlight", mark: "2023 · Frnace", card: "En 2023, la France est à 1,64." }], own).gestures[0].mark).toBe("2023 · France");
  });
});

// The same run, had the beat marked only France: the plate drew one line under a takeaway that compares two countries.
describe("a takeaway naming a country the beat draws no series of", () => {
  const france = [{ do: "trace", mark: "1979", card: "En 1979, la France est à 1,86." }, { do: "name", mark: "2023 · France", card: "En 2023, la France est à 1,64." }];

  it("should refuse the plate, naming the country left undrawn", () => {
    expect(() => stage(france)).toThrow(/the takeaway names Italie.*draws no point of it.*only France/);
  });

  it("should accept the plate once that country's series is drawn", () => {
    const both = readPoints([1979, 2023].flatMap((t) => [{ series: "France", t, value: 1.8 }, { series: "Italie", t, value: 1.3 }]));
    expect(stageTime({ gestures: france, model: timeModel({ variant: "line", points: both }), format: "scrolly", claim, repair: true }).gestures.length).toBeGreaterThan(0);
  });

  it("should leave a series that is no country alone", () => {
    const world = readPoints([1979, 2023].map((t) => ({ series: "Monde", t, value: 3 })));
    const said = { takeaway: "Le monde a vu sa fécondité divisée par deux, et la France aussi.", subject: "Le monde" };
    expect(stageTime({ gestures: [{ do: "trace", mark: "1979", card: "En 1979, le monde est à 3,00." }], model: timeModel({ variant: "line", points: world }), format: "scrolly", claim: said, repair: true }).gestures.length).toBe(1);
  });
});
