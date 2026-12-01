// A people names its place, whatever its ending. p1-repro-vietnam-clean-cooking (Gemma 12B, Osaurus, 2026-12-01):
// "The share of Vietnamese cooking mainly with clean fuels rose from 15 per cent in 2000 to 91 per cent in 2024,
// passing the world average in 2014" came back "contradicted" about the World row, read off the lowercase "world";
// the journalist then cut the clause to get past it. The demonym rule only knew "-n" endings (Indonesians, Haitians).
// The rows here are synthetic.

import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped skill module
import { groundTakeaway } from "../../skills/storyboard/scripts/ground-claim.mjs";

const PLACES: [string, number, number][] = [
  ["Vietnam", 15, 91],
  ["China", 30, 85],
  ["Lebanon", 90, 99],
  ["Portugal", 95, 100],
  ["Togo", 2, 12],
  ["Pakistan", 30, 52],
  ["Somalia", 1, 4],
  ["Poland", 97, 100],
  ["Turkey", 80, 98],
  ["Germany", 99, 100],
  ["Niger", 1, 3],
  ["Nigeria", 2, 25],
  ["Philippines", 40, 52],
  ["World", 47, 75],
];
const rows = ["entity,year,clean_cooking_pct"];
for (const [e, a, b] of PLACES)
  rows.push(`${e},2000,${a}`, `${e},2014,${(a + b) / 2}`, `${e},2024,${b}`);
const csv = rows.join("\n");
const profile = {
  rows: rows.length - 1,
  columns: [
    { name: "entity", type: "text" },
    { name: "year", type: "integer", min: 2000, max: 2024 },
    { name: "clean_cooking_pct", type: "number", min: 1, max: 100 },
  ],
};
const verdict = (people: string, a: number, b: number) =>
  groundTakeaway(
    `The share of ${people} cooking mainly with clean fuels rose from ${a} per cent in 2000 to ${b} per cent in 2024, passing the world average in 2014.`,
    profile as never,
    { csv },
  ).claims.find((c: { claim: string }) => /from \d/.test(c.claim))?.verdict;

describe("a demonym names the place it belongs to, whatever its ending", () => {
  for (const [people, place] of [
    ["Vietnamese", "Vietnam"],
    ["Chinese", "China"],
    ["Lebanese", "Lebanon"],
    ["Portuguese", "Portugal"],
    ["Togolese", "Togo"],
    ["Pakistanis", "Pakistan"],
    ["Somalis", "Somalia"],
    ["Polish households", "Poland"],
    ["Turkish households", "Turkey"],
    ["Germans", "Germany"],
    ["Nigerians", "Nigeria"],
    ["Filipinos", "Philippines"],
  ] as const) {
    const [, a, b] = PLACES.find(([e]) => e === place)!;
    it(`should read ${people} as ${place}`, () => {
      expect(verdict(people, a, b)).toBe("supported");
    });
  }

  it("should read a place named as itself before any longer name its ending suggests", () => {
    expect(verdict("people in Niger", 1, 3)).toBe("supported");
  });

  it("should still refute a demonym with figures its place does not hold", () => {
    expect(verdict("Vietnamese", 16, 91)).toBe("contradicted");
  });
});

describe("a row read off a lowercase word", () => {
  it("should not refute a claim whose named people the table does not carry", () => {
    expect(verdict("Wakandans", 15, 91)).toBe("unverifiable");
  });

  it("should still read the world's own share off the lowercase word", () => {
    const claims = groundTakeaway(
      "The world's share cooking mainly with clean fuels rose from 47 per cent in 2000 to 75 per cent in 2024.",
      profile as never,
      { csv },
    ).claims;
    expect(
      claims.find((c: { claim: string }) => /from \d/.test(c.claim))?.verdict,
    ).toBe("supported");
  });
});
