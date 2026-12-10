// sealed6-gr-summer-maxima on Qwen3.5-9B (2026-12-10): the editor was sent the first 12,000 characters of a CSV sorted
// by station, so it proposed two framings on Corfu and wrote "the data comes from one station only"; the storyboard then
// told the journalist four times that Kalamata is not in the data. 18 of 57 past stories had their CSV cut the same way.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkEditorProposals, editorBrief } from "../src/editor-check.ts";
import { csvDigest, profileDigest } from "../src/source-digest.ts";

const days = Array.from({ length: 90 }, (_, i) => `2024-${String(6 + Math.floor(i / 30)).padStart(2, "0")}-${String((i % 30) + 1).padStart(2, "0")}`);
const daily = ["entity,date,tmax_c", ...["Corfu", "Larissa", "Kalamata"].flatMap((e, k) => days.map((d, i) => `${e},${d},${(30 + k + i / 10).toFixed(1)}`))].join("\n");
const panel = { panel: { entity: "entity", period: "date" }, rowCount: 270, columns: [] };

const iso = (i: number) => String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26), 88);
const yearly = ["entity,code,year,rate", ...Array.from({ length: 100 }, (_, i) => [2000, 2010, 2023].map((y) => `Land${i},${iso(i)},${y},${i + (y - 2000) / 100}`)).flat(), "World,,2000,50", "World,,2010,49", "World,,2023,48"].join("\n");
const yearPanel = { panel: { entity: "entity", period: "year" } };

describe("the digest of a CSV too long to send whole", () => {
  it("should name every group, however the file is sorted", () => {
    expect(csvDigest(daily, panel)).toMatch(/"Corfu", "Larissa", "Kalamata"/);
  });
  it("should give each group's readings of a year their count, median and dated maximum", () => {
    expect(csvDigest(daily, panel)).toMatch(/Kalamata, 2024: 90 readings, min 32, median 36\.45, max 40\.9 \(2024-08-30\)/);
  });
  it("should rank a country table at its latest period", () => {
    expect(csvDigest(yearly, yearPanel)).toMatch(/rate in 2023, highest: Land99 99\.23/);
  });
  it("should say the lowest of the latest period too", () => {
    expect(csvDigest(yearly, yearPanel)).toMatch(/lowest: Land0 0\.23/);
  });
  it("should keep a row without a country code out of the ranking and give it its own line", () => {
    const d = csvDigest(yearly, yearPanel);
    expect(d).toMatch(/World: 50 in 2000, 48 in 2023/);
  });
  it("should say it is computed over every row", () => {
    expect(csvDigest(daily, panel)).toMatch(/270 rows.*computed over all of them/s);
  });
  it("should still say something of a table with no panel", () => {
    expect(csvDigest(daily, {})).toMatch(/tmax_c: 90 values|tmax_c: \d+ values from 30 to 40\.9/);
  });
  it("should read a month column the profile names no panel for", () => {
    const months = ["2020-03", "2020-04", "2020-05"];
    const us = ["state,month,rate", ...Array.from({ length: 80 }, (_, i) => months.map((m) => `State${i},${m},${i === 30 && m === "2020-04" ? 30.5 : 5 + i / 100}`)).flat()].join("\n");
    expect(csvDigest(us, { panel: null })).toMatch(/highest reading of all: State30 30\.5 in 2020-04/);
  });
  it("should read no panel in a flow table, whose origin repeats within a year", () => {
    expect(csvDigest("from,to,year,people\nA,B,2020,1\nA,C,2020,2\nB,A,2020,3", {})).toContain("The first rows:");
  });
  it("should read an empty cell as no reading, never as 0", () => {
    expect(csvDigest(`${daily}\nCorfu,2024-09-01,`, panel)).toMatch(/Corfu, 2024: 90 readings, min 30,/);
  });
  it("should stay short", () => {
    expect(csvDigest(yearly, yearPanel).length).toBeLessThan(6000);
  });
});

describe("the digest of a long profile", () => {
  const long = { rowCount: 3, panel: { coverage: { byPeriod: Array.from({ length: 543 }, () => ({ period: null, entities: 5 })) } } };
  it("should keep the first items of a long list and say how many there are", () => {
    expect(profileDigest(JSON.stringify(long))).toMatch(/543 items, the first 3 shown/);
  });
  it("should keep every short field", () => {
    expect(profileDigest(JSON.stringify(long))).toContain('"rowCount": 3');
  });
});

describe("the editor's brief on a long story", () => {
  const dir = mkdtempSync(join(tmpdir(), "brief-"));
  mkdirSync(join(dir, "source"));
  const csv = [daily.split("\n")[0], ...Array.from({ length: 3 }, () => daily.split("\n").slice(1)).flat()].join("\n");
  writeFileSync(join(dir, "source/data.csv"), csv);
  writeFileSync(join(dir, "source/article.md"), "Article.");
  writeFileSync(join(dir, "source/profile.json"), JSON.stringify(panel));
  it("should hold the last group of the file", () => {
    expect(editorBrief(dir)).toContain("Kalamata, 2024");
  });
  it("should cut nothing without its digest", () => {
    expect(editorBrief(dir)).not.toContain("truncated at");
  });
  it("should take a median the digest printed as sourced", () => {
    const checked = checkEditorProposals(JSON.stringify({ proposals: [{ takeaway: "The median in Kalamata was 36.45.", evidence: [], limits: [] }] }), dir);
    expect(checked![0]!.unsourcedNumbers).toEqual([]);
  });
});
