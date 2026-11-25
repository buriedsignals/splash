import { describe, expect, it } from "bun:test";
import { timeModel, validateTime } from "../craft/_shared/gesture-family-time.mjs";
import {
  GestureRefusal,
  strictly,
  validateGestures,
} from "../craft/_shared/gesture-core.mjs";

const ROWS = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.705 },
  { name: "South Korea", value: 0.721 },
  { name: "Saint Barthelemy", value: 0.801 },
  { name: "Taiwan", value: 0.865 },
];
const CLAIM = {
  takeaway: "Macao had the lowest fertility rate in the data.",
  unit: "children per woman",
};
const check = (note: string) =>
  validateGestures({
    gestures: [{ do: "compare", marks: ["Macao", "Saint Barthelemy"], note }],
    rows: ROWS,
    family: "length",
    format: "static",
    claim: CLAIM,
  });
const refusalOf = (note: string): GestureRefusal | undefined => {
  try {
    strictly(() => check(note));
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a compare's words name the row it lays under its subject", () => {
  it("should refuse vs. 0.80 with a fix that names Saint Barthelemy", () => {
    expect(refusalOf("vs. 0.80")?.fix).toEqual({
      set: { index: 0, field: "note", value: "vs. 0.80 (Saint Barthelemy)" },
    });
  });

  it("should apply the naming itself outside strict mode", () => {
    expect(check("vs. 0.80").gestures[0].note).toBe(
      "vs. 0.80 (Saint Barthelemy)",
    );
  });

  it("should accept a note that already names the compared row", () => {
    expect(refusalOf("0.66 vs. 0.80 in Saint Barthelemy")).toBeUndefined();
  });
});

// sealed2-fr-france-italie (12B, 2026-11-25): "2023 : 1,64, 2023 : 1,20" compared France and Italy in 2023 and named
// the year twice and neither country; a line's note is not drawn beside its point, so it names both.
describe("a time compare's words name what sets its readings apart", () => {
  const points = ["France", "Italie"].flatMap((series, s) => [2022, 2023].map((t, k) => ({ series, t, key: String(t), value: s ? 1.21 - k * 0.01 : 1.6 + k * 0.04 })));
  const model = timeModel({ variant: "line", points, lang: "fr" });
  const claim = { takeaway: "La France a un taux de fécondité supérieur à celui de l'Italie.", unit: "enfants par femme" };
  const fixOf = (marks: string[], note: string) => {
    try {
      strictly(() => validateTime({ gestures: [{ do: "compare", marks, note }], model, format: "static", claim }));
    } catch (error) {
      if (error instanceof GestureRefusal) return error.fix;
      throw error;
    }
  };

  it("should name both series when two series are compared at one time", () => {
    expect(fixOf(["2023 · France", "2023 · Italie"], "2023 : 1,64, 2023 : 1,20")).toEqual({ set: { index: 0, field: "note", value: "2023 : 1,64, 2023 : 1,20 (France, Italie)" } });
  });

  it("should accept a note naming both series", () => {
    expect(fixOf(["2023 · France", "2023 · Italie"], "France 1,64, Italie 1,20")).toBeUndefined();
  });

  it("should name the other time when one series is compared with itself", () => {
    expect(fixOf(["2023 · France", "2022 · France"], "1,64 contre 1,60")).toEqual({ set: { index: 0, field: "note", value: "1,64 contre 1,60 (2022)" } });
  });
});
