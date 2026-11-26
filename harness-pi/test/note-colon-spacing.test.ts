import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
import { readPoints, timeModel, validateTime } from "../craft/_shared/gesture-family-time.mjs";

// sealed2-wp-world-rise seeded (Qwen3.5-9B on Osaurus, 2026-11-26): an English story's compare note read
// "1990 : 9.3%, up to 27.0% by 2025" — the space before the colon is French typography, not English.
const points = (
  [
    ["World", 1990, 9.3],
    ["World", 2025, 27.0],
    ["Europe", 1990, 13.5],
    ["Europe", 2025, 32.6],
  ] as [string, number, number][]
).map(([series, t, value]) => ({ series, t, value }));
const model = timeModel({ variant: "line", points: readPoints(points) });
const offered = (note: string, language: string) => {
  try {
    strictly(() =>
      validateTime({
        gestures: [
          { do: "reveal", mark: "World" },
          { do: "compare", marks: ["1990 · World", "2025 · World"], note },
          { do: "pull-back", mark: "World" },
        ],
        model,
        format: "video",
        claim: { takeaway: "The world's share almost tripled between 1990 and 2025, from 9.3 per cent to 27.0 per cent.", subject: "World", language },
      }),
    );
    return note;
  } catch (e: any) {
    return e.fix?.set?.value ?? e.message;
  }
};

describe("a note's space before a colon", () => {
  it("should be dropped in an English story", () => {
    expect(offered("1990 : 9.3%, up to 27.0% by 2025", "en")).toBe("1990: 9.3%, up to 27.0% by 2025");
  });

  it("should be kept in a French story", () => {
    expect(offered("1990 : 9.3%, up to 27.0% by 2025", "fr")).toBe("1990 : 9.3%, up to 27.0% by 2025");
  });

  it("should be kept when the story names no language", () => {
    expect(offered("1990 : 9.3%, up to 27.0% by 2025", "")).toBe("1990 : 9.3%, up to 27.0% by 2025");
  });
});
