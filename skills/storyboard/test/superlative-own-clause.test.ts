// A SUPERLATIVE'S SUBJECT IS READ IN ITS OWN CLAUSE. sealed5-cc-latam-map (Gemma 12B, Osaurus, 2026-11-29): "In 2024
// only 6 per cent of Haitians cooked mainly with clean fuels, the lowest share in Latin America and the Caribbean;
// Guatemala came next with 51 per cent." The clause before "lowest" names no table key ("Haitians"), so the fallback
// read the whole sentence, found "Guatemala" past the semicolon and refuted a true takeaway — which the storyboard
// then cut down. The rows here are synthetic.

import { describe, expect, it } from "bun:test";
import { groundTakeaway } from "../scripts/ground-claim.mjs";

const csv = [
  "entity,code,year,clean_cooking_pct",
  "Haiti,HTI,2024,6",
  "Guatemala,GTM,2024,51",
  "Honduras,HND,2024,57",
  "Chile,CHL,2024,96",
].join("\n");
const profile = {
  rows: 4,
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "integer", min: 2024, max: 2024 },
    { name: "clean_cooking_pct", type: "number", min: 6, max: 96 },
  ],
};
const lowest = (takeaway: string) =>
  groundTakeaway(takeaway, profile as never, { csv }).claims.find((c: any) =>
    /lowest/.test(c.claim),
  );

describe("a superlative's subject stays in its own clause", () => {
  it("should not refute the lowest with a place named after the semicolon", () => {
    expect(
      lowest(
        "In 2024 only 6 per cent of Haitians cooked mainly with clean fuels, the lowest share in Latin America and the Caribbean; Guatemala came next with 51 per cent.",
      )?.verdict,
    ).not.toBe("contradicted");
  });
  it("should still read a subject written after the marker in the same clause", () => {
    expect(
      lowest("In 2024 the country with the lowest share was Haiti.")?.verdict,
    ).toBe("supported");
  });
});

// sealed5-br-northeast-top (Gemma 12B, Osaurus, 2026-11-29): "the five Brazilian states with the highest illiteracy
// rates were all in the North-East: Alagoas and Piauí at 13.1 per cent, Paraíba at 11.6, Ceará at 11.1 and Maranhão
// at 10.9" was read as Maranhão alone holding the highest, and refuted. The rows here are synthetic.
describe("a counted superlative claims the set it lists", () => {
  const states = [
    "entity,code,year,rate",
    "Alagoas,AL,2025,13.1",
    "Piauí,PI,2025,13.1",
    "Paraíba,PB,2025,11.6",
    "Ceará,CE,2025,11.1",
    "Maranhão,MA,2025,10.9",
    "Bahia,BA,2025,10.2",
    "São Paulo,SP,2025,2.1",
  ].join("\n");
  const sp = {
    rows: 7,
    columns: [
      { name: "entity", type: "text" },
      { name: "code", type: "text" },
      { name: "year", type: "integer", min: 2025, max: 2025 },
      { name: "rate", type: "number", min: 2.1, max: 13.1 },
    ],
  };
  const highest = (takeaway: string) =>
    groundTakeaway(takeaway, sp as never, { csv: states }).claims.find(
      (c: any) => /highest/.test(c.claim),
    );
  const sentence = (fifth: string, v: string) =>
    `In 2025 the five Brazilian states with the highest illiteracy rates were all in the North-East: Alagoas and Piauí at 13.1 per cent, Paraíba at 11.6, Ceará at 11.1 and ${fifth} at ${v}.`;
  it("should support five listed states that are the five highest", () => {
    expect(highest(sentence("Maranhão", "10.9"))?.verdict).toBe("supported");
  });
  it("should contradict a listed set that leaves out a higher state", () => {
    expect(highest(sentence("São Paulo", "2.1"))?.verdict).toBe(
      "contradicted",
    );
  });
});
