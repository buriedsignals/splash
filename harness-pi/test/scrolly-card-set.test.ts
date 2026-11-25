import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly } from "../craft/_shared/gesture-core.mjs";
import { stageScrolly } from "../craft/_shared/gesture-scrolly.mjs";

// sealed2-wp-half-seats (12B, 2026-11-25, bar scrolly). Synthetic rows of the same shape: six of eight places at or
// over 50, four of them in one region.
const ROWS = [
  { name: "Alba", value: 64 },
  { name: "Brava", value: 56 },
  { name: "Corla", value: 55 },
  { name: "Delta", value: 51 },
  { name: "Esto", value: 50 },
  { name: "Fara", value: 50 },
  { name: "Gora", value: 49 },
  { name: "Hela", value: 46 },
];
const SIX = ["Alba", "Brava", "Corla", "Delta", "Esto", "Fara"];
const CLAIM = { takeaway: "Six places had women in at least half the seats, four of them in the south: Brava, Corla, Delta and Esto.", unit: "%" };
const refusalOf = (gestures: object[]): GestureRefusal | undefined => {
  try {
    strictly(() => stageScrolly({ gestures, rows: ROWS, claim: CLAIM }));
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};
const close = { do: "pull-back", card: "Brava leads the south." };

describe("a scrolly card counts the rows its picture keeps", () => {
  it("should accept a filter card that says how many rows it keeps", () => {
    expect(refusalOf([{ do: "filter", marks: SIX, card: "These six places had women in at least half the seats." }, close])).toBeUndefined();
  });

  it("should accept the count in digits too", () => {
    expect(refusalOf([{ do: "filter", marks: SIX, card: "These 6 places had women in at least half the seats." }, close])).toBeUndefined();
  });

  it("should accept a digit count no row's rank happens to equal", () => {
    expect(refusalOf([{ do: "filter", marks: ["Esto", "Fara", "Gora"], card: "These 3 places sit on the half line." }, { do: "pull-back", card: "Esto sits on it." }])).toBeUndefined();
  });

  it("should still refuse a filter card that states no figure its picture shows", () => {
    expect(refusalOf([{ do: "filter", marks: SIX, card: "These places had women in at least half the seats." }, close])?.field).toBe("gestures[0].card");
  });
});

// The repair the 12B was handed appended a bare "(64)" to a sentence about six places; it printed as written.
describe("the figure a card's repair adds", () => {
  it("should say whose figure it is", () => {
    const fix = refusalOf([{ do: "filter", marks: SIX, card: "These places had women in at least half the seats." }, close])?.fix as any;
    expect(fix.set.value).toBe("These places had women in at least half the seats. (Alba: 64)");
  });
});

// "Brava, Corla, Delta and Esto represent four of these six" was played over Brava alone in the accent.
describe("a highlight marks the rows its card names", () => {
  it("should refuse a highlight of one row whose card names others, and mark them all", () => {
    const fix = refusalOf([
      { do: "filter", marks: SIX, card: "These six places had women in at least half the seats." },
      { do: "highlight", mark: "Brava", card: "Brava, Corla, Delta and Esto make four of these six, all in the south." },
      close,
    ])?.fix as any;
    expect(fix.set.value.marks).toEqual(["Brava", "Corla", "Delta", "Esto"]);
  });

  it("should accept the highlight once it marks them, its card counting them", () => {
    expect(refusalOf([
      { do: "filter", marks: SIX, card: "These six places had women in at least half the seats." },
      { do: "highlight", marks: ["Brava", "Corla", "Delta", "Esto"], card: "Brava, Corla, Delta and Esto make four of these six, all in the south." },
      close,
    ])).toBeUndefined();
  });

  it("should accept a highlight whose card names one other row beside its own", () => {
    expect(refusalOf([{ do: "highlight", mark: "Brava", card: "Brava reaches 56, ahead of Corla." }, close])).toBeUndefined();
  });
});
