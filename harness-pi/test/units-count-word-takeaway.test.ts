// sealed2-wp-half-seats (12B, Osaurus, 2026-11-25): "Six countries had women in at least half the seats…" — a pictogram
// revealed, named and bracketed the block of those six, and every gesture was refused as serving no part of the
// takeaway: the count was written as a word, and only digits were read for the group the takeaway is about.
import { describe, expect, it } from "bun:test";
import { GestureRefusal } from "../craft/_shared/gesture-core.mjs";
import * as family from "../craft/_shared/gesture-family-units.mjs";
import * as scrollyUnits from "../craft/_shared/gesture-units-scrolly.mjs";
import * as scrollyLength from "../craft/_shared/gesture-scrolly.mjs";

const { partitionOf, stageUnits } = family as any;

const units = [
  ...Array.from({ length: 6 }, (_, i) => ({ name: `High ${i}`, value: 50 + i })),
  ...Array.from({ length: 30 }, (_, i) => ({ name: `Low ${i}`, value: 5 + i })),
];
const beat = {
  units,
  blocks: [
    { key: "half_or_more", name: "at least 50%", min: 50 },
    { key: "less_than_half", name: "under 50%", max: 50 },
  ],
};
const gestures = [
  { do: "reveal", mark: "half_or_more" },
  { do: "name", mark: "half_or_more", note: "6 countries" },
];

const refusalOf = (takeaway: string) => {
  try {
    stageUnits({ gestures, partition: partitionOf(beat, "pictogram-isotype"), claim: { takeaway }, format: "scrolly", schedule: (v: any) => v });
  } catch (error) {
    if (error instanceof GestureRefusal) return error.message;
    throw error;
  }
};

describe("a units takeaway that writes its count as a word", () => {
  it("should read Six as the count of the block it is about", () => {
    expect(refusalOf("Six countries had women in at least half the seats of their parliament in 2025.")).toBeUndefined();
  });

  it("should read six in French as well", () => {
    expect(refusalOf("Six pays avaient au moins la moitié de femmes au parlement en 2025.")).toBeUndefined();
  });

  it("should still refuse a takeaway whose count word matches no block", () => {
    expect(refusalOf("Nine countries had women in at least half the seats of their parliament in 2025.")).toBeDefined();
  });
});

describe("a units scrolly card that writes its count as a word", () => {
  const { scheduleUnitsScrolly } = scrollyUnits as any;
  const { checkCards } = scrollyLength as any;
  const cardRefusal = (card: string) => {
    const partition = partitionOf(beat, "pictogram-isotype");
    const { groups } = partition;
    const list = [
      { do: "reveal", mark: "half_or_more", card: "A square for each of the 36 countries." },
      { do: "name", mark: "half_or_more", note: "6 countries", card },
    ];
    try {
      stageUnits({
        gestures: list, partition, claim: { takeaway: "Six countries had women in at least half the seats in 2025." }, format: "scrolly",
        schedule: (valid: any) => {
          const s = scheduleUnitsScrolly({ gestures: valid, groups });
          checkCards({ gestures: valid, plan: s.plan, rows: groups.map((g: any) => ({ name: g.name, value: g.count })), facts: Object.fromEntries(groups.map((g: any) => [g.name, [g.lo, g.hi].filter(Number.isFinite)])) });
          return s;
        },
      });
    } catch (error) {
      if (error instanceof GestureRefusal) return error.message;
      throw error;
    }
  };

  it("should take Six as stating the 6 its picture shows", () => {
    expect(cardRefusal("Six countries had women in at least half the seats of their parliament in 2025.")).toBeUndefined();
  });

  it("should still refuse a card whose count word is not what its picture shows", () => {
    expect(cardRefusal("Nine countries had women in at least half the seats of their parliament in 2025.")).toBeDefined();
  });
});

// The same card: "at least half the seats" is the block's own 50 % edge, not a ratio between two rows.
describe("a units scrolly card whose ratio word is the block's edge", () => {
  it("should take half as the 50 % its block starts at", () => {
    const partition = partitionOf(beat, "pictogram-isotype");
    const { groups } = partition;
    const facts = Object.fromEntries(groups.map((g: any) => [g.name, [g.lo, g.hi].filter(Number.isFinite)]));
    const run = (card: string) => {
      try {
        stageUnits({
          gestures: [{ do: "name", mark: "half_or_more", note: "6 countries", card }], partition, claim: { takeaway: "6 countries had women in at least half the seats in 2025." }, format: "scrolly",
          schedule: (valid: any) => {
            const s = (scrollyUnits as any).scheduleUnitsScrolly({ gestures: valid, groups });
            (scrollyLength as any).checkCards({ gestures: valid, plan: s.plan, rows: groups.map((g: any) => ({ name: g.name, value: g.count })), facts });
            return s;
          },
        });
      } catch (error) {
        if (error instanceof GestureRefusal) return error.message;
        throw error;
      }
    };
    expect(run("6 countries had women in at least half the seats.")).toBeUndefined();
  });
});

// Card 4 of the same run: a pull-back card whose only figure is "Six" carries the takeaway.
describe("a units pull-back card that states its count as a word", () => {
  const partition = partitionOf(beat, "pictogram-isotype");
  const { groups } = partition;
  const facts = Object.fromEntries(groups.map((g: any) => [g.name, [g.lo, g.hi].filter(Number.isFinite)]));
  const run = (card: string) => {
    try {
      stageUnits({
        gestures: [
          { do: "name", mark: "half_or_more", note: "6 countries", card: "6 countries had women in at least half the seats." },
          { do: "pull-back", card },
        ],
        partition, claim: { takeaway: "Six countries had women in at least half the seats in 2025." }, format: "scrolly",
        schedule: (valid: any) => {
          const s = (scrollyUnits as any).scheduleUnitsScrolly({ gestures: valid, groups });
          (scrollyLength as any).checkCards({ gestures: valid, plan: s.plan, rows: groups.map((g: any) => ({ name: g.name, value: g.count })), facts });
          return s;
        },
      });
    } catch (error) {
      if (error instanceof GestureRefusal) return error.message;
      throw error;
    }
  };

  it("should take Six as a figure the card states", () => {
    expect(run("Six countries had women in at least half the seats of their parliament in 2025.")).toBeUndefined();
  });

  it("should still refuse a pull-back card that states nothing", () => {
    expect(run("Parliaments changed a lot.")).toBeDefined();
  });
});

// The same run, next round: told to act on the set in ONE gesture whose note states its count, the 12B put
// "6 countries" on the reveal of that block, and the reveal's note was refused as "a figure of other rows".
describe("a reveal whose note states the count of the block it reveals", () => {
  const refusalOf = (note: string) => {
    try {
      stageUnits({
        gestures: [{ do: "reveal", mark: "half_or_more", note }], partition: partitionOf(beat, "pictogram-isotype"),
        claim: { takeaway: "Six countries had women in at least half the seats in 2025." }, format: "scrolly", schedule: (v: any) => v,
      });
    } catch (error) {
      if (error instanceof GestureRefusal) return error.message;
      throw error;
    }
  };

  it("should take the block's own count", () => {
    expect(refusalOf("6 countries")).toBeUndefined();
  });

  it("should still refuse the other block's count", () => {
    expect(refusalOf("30 countries")).toBeDefined();
  });
});
