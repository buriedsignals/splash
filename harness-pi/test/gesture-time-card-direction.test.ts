import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly } from "../craft/_shared/gesture-core.mjs";
import { readPoints, timeModel, validateTime } from "../craft/_shared/gesture-family-time.mjs";
import { checkTimeCards, scheduleTimeScrolly } from "../craft/_shared/gesture-time-scrolly.mjs";

const points = readPoints(
  [
    ["France", [2.965, 1.863, 1.876, 1.639]],
    ["Italie", [2.523, 1.733, 1.249, 1.198]],
  ].flatMap(([series, values]) => [1950, 1979, 2000, 2023].map((t, k) => ({ series, t, value: (values as number[])[k] }))),
);
const model = timeModel({ variant: "line", points });
const claim = {
  takeaway: "La France garde une fécondité supérieure à celle de l'Italie : 1,64 enfant par femme en 2023, contre 1,20.",
  subject: "La France",
  entity: "France",
};
const fmt = (x: number) => x.toFixed(2).replace(".", ",");
const cards = (card: string) => {
  const v = validateTime({ gestures: [{ do: "trace", mark: "France", card }], model, format: "scrolly", claim });
  const s = scheduleTimeScrolly({ model, valid: v.gestures, format: fmt, subject: v.subject });
  try {
    strictly(() => checkTimeCards({ model, valid: v.gestures, plan: s.plan, format: fmt, subject: v.subject }));
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
  return null;
};

// sealed2-fr-france-italie seeded, Qwen3.5-9B on Osaurus (2026-11-26): "De 1950 à 1979, le taux français monte et se
// stabilise autour de 2 enfants par femme" — France fell from 2,97 to 1,86 over those years, and the card shipped.
describe("a card that says which way a series ran between two times", () => {
  it("should refuse a rise the readings show as a fall, offering the falling word", () => {
    const error = cards("De 1950 à 1979, le taux français monte jusqu'à 1,86.");
    expect(error?.fix.set.value).toBe("De 1950 à 1979, le taux français baisse jusqu'à 1,86.");
  });

  it("should accept the direction the readings show", () => {
    expect(cards("De 1950 à 1979, le taux français baisse jusqu'à 1,86.")).toBeNull();
  });

  it("should read a span written with since, up to the last reading", () => {
    expect(cards("Depuis 1979, la France augmente jusqu'à 1,64.")?.message).toMatch(/1979.*2023|1,86.*1,64/);
  });
});

// sealed2-fr-france-italie run 6 (Qwen3.5-9B on Osaurus, 2026-11-26): "La courbe italienne descend progressivement depuis
// plus de 50 ans" — the chart spans 1950 to 2023 — was refused with "write … depuis plus de 37 ans", a false sentence.
describe("a card that states a duration in years", () => {
  it("should accept a number of years within the span the chart draws", () => {
    expect(cards("En 2023, la France est à 1,64, après plus de 50 ans de baisse.")).toBeNull();
  });

  it("should still refuse a number of years longer than the chart", () => {
    expect(cards("En 2023, la France est à 1,64, après plus de 90 ans de baisse.")).not.toBeNull();
  });
});
