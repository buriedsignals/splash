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
  // 2024 drawn after: 2023 is no last reading, whose note the end labels would already say (time-note-restates-end-label).
  const points = ["France", "Italie"].flatMap((series, s) => [2022, 2023, 2024].map((t, k) => ({ series, t, key: String(t), value: s ? 1.21 - k * 0.01 : 1.6 + k * 0.04 })));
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

// sealed2-wp-world-rise (12B, 2026-11-25): "Europe is significantly higher than the world average." compared Europe
// and the world in 2025 and stated no figure; GRAMMAR.md: a compare's note states the gap or ratio.
describe("a compare's words state its readings", () => {
  const points = ["World", "Europe"].flatMap((series, s) => [2024, 2025].map((t, k) => ({ series, t, key: String(t), value: s ? 32.4 + k * 0.2 : 26.8 + k * 0.2 })));
  const model = timeModel({ variant: "line", points, lang: "en" });
  const claim = { takeaway: "The world share reached 27.0 per cent in 2025.", unit: "%" };
  const fixOf = (note: string) => {
    try {
      strictly(() => validateTime({ gestures: [{ do: "compare", marks: ["2025 · World", "2025 · Europe"], note }], model, format: "static", claim }));
    } catch (error) {
      if (error instanceof GestureRefusal) return error.fix;
      throw error;
    }
  };

  it("should refuse a note with no figure and write both readings into it", () => {
    expect(fixOf("Europe is significantly higher than the world average.")).toEqual({ set: { index: 0, field: "note", value: "Europe is significantly higher than the world average (World 27.0, Europe 32.6)" } });
  });

  it("should accept a note that states both readings", () => {
    expect(fixOf("World 27.0 against Europe 32.6")).toBeUndefined();
  });

  // sealed2-fr-france-italie run 5 (Qwen3.5-9B on Osaurus, 2026-11-26): "1979 : France > Italie" was refused with the
  // readings written in, and the craft ran out its fifteen minutes re-sending the gestures instead of taking them.
  it("should write both readings into the note itself outside strict mode", () => {
    const out = validateTime({ gestures: [{ do: "compare", marks: ["2025 · World", "2025 · Europe"], note: "Europe is higher." }], model, format: "static", claim });
    expect(out.gestures[0].note).toBe("Europe is higher (World 27.0, Europe 32.6)");
  });
});
