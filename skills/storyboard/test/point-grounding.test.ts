// A FIGURE TIED TO A NAMED SUBJECT AND A PERIOD, AND A SENTENCE THAT COMPARES TWO SUBJECTS (2026-11-28).
//
// Three true takeaways from the sealed urbanisation stories came back wrong on the real OWID file:
// "In 2025 Japan was 92.3 per cent urban and India 35.7 per cent" was unverifiable (no shape read a subject's
// own figure at a period); "In 1950 India was more urban than China, 17.2 per cent against 11.2; in 2025 ..." was
// contradicted (a two-year pair read across the semicolon, as China's trend from 1950 to 2025); and "Malawi and
// Niger were the least urban ..., while Gabon was the most urban" was contradicted (the second superlative bound
// to the first clause's subjects). The rows below are the real file's.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { profileTable } from "../../intake/scripts/profile.mjs";
import { groundTakeaway } from "../scripts/ground-claim.mjs";
import { resolveGrounding } from "../scripts/propose.mjs";

const TABLE = [
  ["entity", "code", "year", "urban_share"],
  ["Africa", "OWID_AFR", "1950", "14.578"],
  ["Africa", "OWID_AFR", "2025", "46.4304"],
  ["Chad", "TCD", "1950", "4.5"],
  ["Chad", "TCD", "2025", "27.565878"],
  ["China", "CHN", "1950", "11.176535"],
  ["China", "CHN", "2025", "66.342995"],
  ["Gabon", "GAB", "1950", "11.4"],
  ["Gabon", "GAB", "2025", "92.08767"],
  ["India", "IND", "1950", "17.188334"],
  ["India", "IND", "2025", "35.689156"],
  ["Japan", "JPN", "1950", "36.9916"],
  ["Japan", "JPN", "2025", "92.30015"],
  ["Malawi", "MWI", "1950", "3.5318244"],
  ["Malawi", "MWI", "2025", "17.594986"],
  ["Niger", "NER", "1950", "5.137447"],
  ["Niger", "NER", "2025", "18.37407"],
];
const csv = TABLE.map((r) => r.join(",")).join("\n");
const profile = profileTable(TABLE);
const verdict = (takeaway: string) =>
  resolveGrounding(takeaway, profile, { csv }).verdict;
const claims = (takeaway: string) =>
  groundTakeaway(takeaway, profile, { csv }).claims as any[];

describe("a subject's own figure at a period", () => {
  it("should support two subjects' figures in one clause", () => {
    expect(
      verdict("In 2025 Japan was 92.3 per cent urban and India 35.7 per cent."),
    ).toBe("supported");
  });
  it("should contradict a figure the subject's row does not hold", () => {
    expect(
      verdict("In 2025 Japan was 82.3 per cent urban and India 35.7 per cent."),
    ).toBe("contradicted");
  });
  it("should pair a listed subject with its figure in the list's order", () => {
    expect(
      verdict("In 2025 India and Japan were 92.3 and 35.7 per cent urban."),
    ).toBe("contradicted");
  });
  it("should read the period of the subject's own clause", () => {
    expect(
      verdict(
        "In 1950 Japan was 37 per cent urban; in 2025 Japan was 92.3 per cent.",
      ),
    ).toBe("supported");
  });
});

describe("two subjects compared in one period", () => {
  const A =
    "In 1950 India was more urban than China, 17.2 per cent against 11.2; in 2025 China was 66.3 per cent urban and India 35.7.";
  it("should support the sealed china-india takeaway", () => {
    expect(verdict(A)).toBe("supported");
  });
  it("should not read a two-year pair across a semicolon", () => {
    expect(
      claims(A).filter((c) => /than China, 17\.2.*; in 2025/.test(c.claim)),
    ).toEqual([]);
  });
  it("should contradict a comparison the period's rows refute", () => {
    expect(verdict("In 1950 China was more urban than India.")).toBe(
      "contradicted",
    );
  });
  it("should support a comparison the period's rows hold", () => {
    expect(verdict("In 1950 India was more urban than China.")).toBe(
      "supported",
    );
  });
});

describe("a superlative after a contrast", () => {
  const T =
    "In 2025 Malawi and Niger were the least urban countries in Africa, 17.6 and 18.4 per cent, while Gabon was the most urban, 92.1 per cent.";
  it("should bind the superlative to the subject of its own clause", () => {
    expect(verdict(T)).toBe("supported");
  });
  it("should contradict the wrong subject after the contrast", () => {
    expect(
      verdict(T.replace("Gabon was", "Chad was").replace("92.1", "27.6")),
    ).toBe("contradicted");
  });
  it("should keep a refused superlative's detail short enough to read", () => {
    const real = readFileSync(join(import.meta.dir, "../../../stories/sealed3-ur-china-india/source/data.csv"), "utf8");
    const rows = real.trim().split("\n").map((l) => l.split(","));
    const refused = groundTakeaway("In 2025 Chad and Niger were the most urban countries in Africa.", profileTable(rows), { csv: real }).claims.find(
      (c: any) => c.verdict === "contradicted",
    );
    expect(refused.detail.length).toBeLessThan(400);
  });
});

describe("a region's countries", () => {
  const real = readFileSync(join(import.meta.dir, "../../../stories/sealed3-ur-china-india/source/data.csv"), "utf8");
  const realProfile = profileTable(real.trim().split("\n").map((l) => l.split(",")));
  const realVerdict = (takeaway: string) => resolveGrounding(takeaway, realProfile, { csv: real }).verdict;
  it("should support the sealed africa-map takeaway on the real file", () => {
    expect(
      realVerdict(
        "In 2025 Malawi and Niger were the least urban countries in Africa, 17.6 and 18.4 per cent, while Gabon was the most urban, 92.1 per cent.",
      ),
    ).toBe("supported");
  });
  it("should keep a territory in the ranking when the sentence does not say country", () => {
    expect(realVerdict("In 2025 Gabon had the highest urban share in Africa.")).toBe("contradicted");
  });
});
