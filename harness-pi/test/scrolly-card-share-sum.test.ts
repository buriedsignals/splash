import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly } from "../craft/_shared/gesture-core.mjs";
import { stageScrolly } from "../craft/_shared/gesture-scrolly.mjs";
import { scheduleVideo } from "../craft/_shared/gesture-video.mjs";

// sealed2-wp-half-seats seeded (Qwen3.5-9B on Osaurus, 2026-11-26): each country's share of women in its own
// parliament, and a bracket card "Cuba, Nicaragua, Bolivia and Mexico together held 214.4% of their combined seats".
const ROWS = [
  { name: "Alba", value: 64 },
  { name: "Brava", value: 56 },
  { name: "Corla", value: 55 },
  { name: "Delta", value: 51 },
  { name: "Esto", value: 46 },
];
const CLAIM = { takeaway: "Alba had the highest share of women in parliament, 64 per cent, ahead of Brava, Corla and Delta.", unit: "share of seats" };
const bracket = (card: string) => [
  { do: "highlight", mark: "Alba", card: "Alba leads with 64 per cent of the seats." },
  { do: "bracket", marks: ["Brava", "Corla", "Delta"], note: "51–56%", card },
];
const refusalOf = (gestures: object[]): GestureRefusal | undefined => {
  try {
    strictly(() => stageScrolly({ gestures, rows: ROWS, claim: CLAIM }));
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a scrolly card over rows that are each a share of their own base", () => {
  it("should refuse a card that adds the shares up", () => {
    expect(refusalOf(bracket("Brava, Corla and Delta together held 162% of their combined seats."))?.message).toMatch(/do not add up/);
  });

  it("should accept a card that states the rows' range", () => {
    expect(refusalOf(bracket("Brava, Corla and Delta each held between 51 and 56 per cent."))).toBeUndefined();
  });

  it("should draw the bracket's range, not a climbing sum", () => {
    const staged = strictly(() => stageScrolly({ gestures: bracket("Brava, Corla and Delta each held between 51 and 56 per cent."), rows: ROWS, claim: CLAIM }));
    expect(staged.scheduled.plan[1].range).toEqual([51, 56]);
  });

  it("should climb no sum beside a video bracket", () => {
    const plan = scheduleVideo({
      gestures: [{ do: "highlight", marks: ["Alba"] }, { do: "bracket", marks: ["Brava", "Corla", "Delta"], note: "51–56%" }, { do: "highlight", marks: ["Esto"] }],
      rows: ROWS,
      shares: true,
    }).plan;
    expect(plan[1].steps).toEqual([]);
  });

  it("should refuse a bracket note that writes the shares as an addition", () => {
    expect(refusalOf([bracket("x")[0], { ...bracket("Brava, Corla and Delta each held between 51 and 56 per cent.")[1], note: "56% + 55% + 51% = 51–56%" }])?.fix).toEqual({
      set: { index: 1, field: "note", value: "51–56%" },
    });
  });
});
