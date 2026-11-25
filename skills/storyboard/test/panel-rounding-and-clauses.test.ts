// A PANEL CLAIM WRITTEN TO FEWER DECIMALS, AND A SENTENCE WITH TWO PERIODS (2026-11-25).
//
// A fertility-rate story's editor wrote "South Korea's rate was 4.46 in 1970"; the table holds 4.459 for South Korea
// in 1970 and 4.46 verbatim for another place in 1951. The check named that other place as the row holding the
// figure and said South Korea owned none — false: 4.459 is 4.46 to the precision the sentence was written to.
// The same story's takeaway, "In 2023 A had the lowest rate; B's was 4.46 in 1970", was refused as naming no single
// year: the superlative's own clause names 2023, the other year belongs to the other clause.
import { describe, expect, it } from "bun:test";
import { profileTable } from "../../intake/scripts/profile.mjs";
import { groundTakeaway } from "../scripts/ground-claim.mjs";

const TABLE = [
  ["entity", "year", "fertility_rate"],
  ["Cayman Islands", "1951", "4.46"],
  ["Cayman Islands", "1970", "3.1"],
  ["Cayman Islands", "2023", "1.2"],
  ["South Korea", "1951", "5.9"],
  ["South Korea", "1970", "4.459"],
  ["South Korea", "2023", "0.72"],
  ["Macao", "1951", "4.9"],
  ["Macao", "1970", "2.4"],
  ["Macao", "2023", "0.662"],
];
const csv = TABLE.map((r) => r.join(",")).join("\n");
const profile = profileTable(TABLE);
const ground = (takeaway: string) => groundTakeaway(takeaway, profile, { csv }).claims;
const detail = (claims: any[]) => claims.map((c) => `${c.verdict}: ${c.detail}`).join(" | ");

describe("a panel figure written to fewer decimals than its cell", () => {
  it("should find it in the sentence's own subject's row", () => {
    expect(detail(ground("South Korea's fertility rate was 4.46 in 1970."))).toContain('holds it for "South Korea"');
  });
  it("should not name a place the sentence does not mention", () => {
    expect(detail(ground("South Korea's fertility rate was 4.46 in 1970."))).not.toContain("Cayman Islands");
  });
});

describe("a superlative in a sentence that names two periods", () => {
  it("should read the period of the superlative's own clause", () => {
    const claims = ground("In 2023 Macao had the lowest fertility rate in the data; South Korea's was 4.46 in 1970.");
    expect(claims.find((c: any) => /lowest/.test(c.claim))?.verdict).toBe("supported");
  });
});
