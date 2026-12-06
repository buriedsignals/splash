import { describe, expect, it } from "bun:test";
import { FAMILIES, familyByNumber, familyFor, needNamedBy, readNeeds, resolveNeed } from "../src/chart-choice.ts";

// eval/choice/family-*.json: word lists tuned on 114 answers read 8 of 42 held-out answers right and 4 wrong;
// the students, given the seven families numbered, read 39 (Qwen) and 37 (12B). Code reads only a family's name.
describe("familyFor", () => {
  it("should read the family's own name, punctuation and case aside", () => {
    expect(familyFor("Change over time.")).toBe("change over time");
  });
  it("should leave a free answer to the student", () => {
    expect(familyFor("How it evolved since 2010.")).toBeUndefined();
  });
  it("should leave a near-name to the student", () => {
    expect(familyFor("Comparison between places.")).toBeUndefined();
  });
  it("should hold a map slot to location whatever the words", () => {
    expect(familyFor("Comparison between categories.", "map")).toBe("location");
  });
});

describe("familyByNumber", () => {
  it("should read the student's number as the family listed at that place", () => {
    expect(familyByNumber("3.")).toBe("distribution");
  });
  it("should read 0 as no family", () => {
    expect(familyByNumber("0")).toBeUndefined();
  });
  it("should read a family's name given instead of its number", () => {
    expect(familyByNumber("Part-to-whole")).toBe("part-to-whole");
  });
});

describe("readNeeds", () => {
  it("should read every need of chart-choice.md with a table of at least two types", () => {
    const needs = readNeeds();
    expect([needs.length, needs.every((n) => n.rows.length >= 2)]).toEqual([20, true]);
  });
  it("should place every need in at least one family", () => {
    const placed = new Set(Object.values(FAMILIES).flat());
    expect(readNeeds().map((_, i) => placed.has(i + 1)).every(Boolean)).toBe(true);
  });
});

describe("resolveNeed", () => {
  it("should accept the need's own words as well as its number", () => {
    expect(resolveNeed("change over time", "2. compare before and after")?.title).toBe("compare before and after");
  });
  // stress-p on the 12B (2026-11-20) wrote the story into need, twice, after being told to give the number.
  it("should read a sentence about the story as the need its words name", () => {
    expect(resolveNeed("comparison between categories", "compare Lisboa (214M), Porto (96M), and the other cities (totaling 394M) to show Lisboa's dominance.")?.title).toBe("rank or compare one value per category");
  });
  // sealed2-wp-half-seats (12B, 2026-11-25): "compare several countries … to see where they stand" read as "compare
  // several series across categories", on "several", and a one-value-per-country story became small multiples.
  it("should not read a quantifier as the need it happens to share", () => {
    expect(resolveNeed("comparison between categories", "The journalist wants to compare several countries (Alba, Brava, Corla and Delta) to see where they stand in terms of women's representation in parliament.")?.title).toBe("rank or compare one value per category");
  });
  it("should name no need when the sentence names none of them", () => {
    expect(resolveNeed("comparison between categories", "Lisboa is big.")).toBeUndefined();
  });
  // r8 road deaths on the 12B (2026-11-20) pasted the whole menu as need: that is no decision.
  it("should name no need when the pick lists several of them", () => {
    expect(resolveNeed("change over time", "show a measured trend over time; compare before and after; show rank changing over time")).toBeUndefined();
  });
});

describe("needNamedBy", () => {
  it("should read the need whose title the words share two stems with", () => {
    expect(needNamedBy("show before and after")?.need.title).toBe("compare before and after");
  });
  it("should give the family that holds the need, numbered within it", () => {
    expect(needNamedBy("compare before and after")).toMatchObject({ family: "change over time", n: 2 });
  });
  it("should leave a family's name to familyFor", () => {
    expect(needNamedBy("Change over time.")).toBeUndefined();
  });
  it("should leave a free answer to the student", () => {
    expect(needNamedBy("How it evolved since 2010.")).toBeUndefined();
  });
});

// sealed6-gr-summer-maxima run 9 (12B, 2026-12-03): the student's own pick, family = "Distribution, station by station"
// (the Greek intent in English), was refused as naming no family, and the storyboard looped to six refusals.
describe("the student's family pick in words", () => {
  it("should read the one family a pick names among other words", () => {
    expect(familyByNumber("Distribution, station by station")).toBe("distribution");
  });
  it("should read no family from a pick that names two", () => {
    expect(familyByNumber("distribution or change over time")).toBeUndefined();
  });
});
