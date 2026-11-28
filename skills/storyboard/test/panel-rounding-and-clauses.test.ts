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
    // Since 2026-11-28 a subject's figure at a period is its own claim, decided against that cell.
    expect(detail(ground("South Korea's fertility rate was 4.46 in 1970."))).toContain('supported: "fertility_rate" for "South Korea" in 1970 = 4.459');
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

// The same takeaway named its subjects as a list — "In 2023 Macao, Hong Kong and South Korea had the lowest rates" —
// and the check read it as a claim about South Korea alone, then refuted it: South Korea is not the single lowest.
// A list of places sharing one superlative claims they are the lowest SET.
describe("a superlative shared by a list of places", () => {
  const lowest = (takeaway: string) => ground(takeaway).find((c: any) => /lowest/.test(c.claim));
  it("should support a list that is exactly the lowest set", () => {
    expect(lowest("In 2023 Macao and South Korea had the lowest fertility rates in the data.")?.verdict).toBe("supported");
  });
  it("should refute a list holding a place above one it leaves out", () => {
    expect(lowest("In 2023 Macao and Cayman Islands had the lowest fertility rates in the data.")?.verdict).toBe("contradicted");
  });
  it("should name the place the list leaves out", () => {
    expect(lowest("In 2023 Macao and Cayman Islands had the lowest fertility rates in the data.")?.detail).toContain('"South Korea"');
  });
  it("should read the list inside its own clause when the sentence names two periods", () => {
    expect(lowest("In 2023 Macao and South Korea had the lowest fertility rates in the data; South Korea's was 4.46 in 1970.")?.verdict).toBe("supported");
  });
});

// The same story's editor proposed "South Korea's fertility rate plummeted from 4.46 in 1970 to 0.72 in 2023": both
// figures are South Korea's own, at the periods named, and the check returned "unverifiable" — a "from A to B" pair
// with a period on each side was never read, while a weaker proposal beside it came back "supported".
describe("a trend with a period on each side of its pair", () => {
  const trend = (takeaway: string) => ground(takeaway).find((c: any) => /from|de /.test(c.claim));
  it("should support a fall both of whose figures the subject holds at the periods named", () => {
    expect(trend("South Korea's fertility rate plummeted from 4.46 in 1970 to 0.72 in 2023.")?.verdict).toBe("supported");
  });
  it("should refute a figure the subject does not hold at its period", () => {
    expect(trend("South Korea's fertility rate fell from 4.46 in 1970 to 0.9 in 2023.")?.verdict).toBe("contradicted");
  });
  it("should refute a direction word the pair runs against", () => {
    expect(trend("South Korea's fertility rate rose from 4.46 in 1970 to 0.72 in 2023.")?.verdict).toBe("contradicted");
  });
  it("should read the French form with decimal commas", () => {
    expect(trend("Le taux de South Korea est passé de 4,46 en 1970 à 0,72 en 2023.")?.verdict).toBe("supported");
  });
});
