import { describe, expect, it } from "bun:test";
import { mapFormat, onePlaceRow, rowCountSaid } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): the beat kept every year of data.json and set the value to
// null outside 2025, so Albania came once per year, and the render refused "ALB is drawn twice" for 15 minutes.
const TABLE = { columns: [{ name: "entity" }, { name: "code" }, { name: "year" }, { name: "share" }] };
const row = (key: string, name: string, value: number | null) => ({ key, name, value });

describe("rows that repeat a place", () => {
  it("should keep the one reading a place has among its unreported years", () => {
    const rows = [row("ALB", "Albania", null), row("ALB", "Albania", 35.7), row("ALB", "Albania", null), row("ISL", "Iceland", 46)];
    expect(onePlaceRow(rows, TABLE, "In 2025 women held 46 per cent")).toEqual([row("ALB", "Albania", 35.7), row("ISL", "Iceland", 46)]);
  });

  it("should keep one unreported row for a place no year reports", () => {
    expect(onePlaceRow([row("XKX", "Kosovo", null), row("XKX", "Kosovo", null)], TABLE, "")).toEqual([row("XKX", "Kosovo", null)]);
  });

  it("should keep one row for a place read the same in every row", () => {
    // The re-run: the beat gave each of Albania's 35 yearly rows the 2025 reading.
    expect(onePlaceRow([row("ALB", "Albania", 35), row("ALB", "Albania", 35), row("ALB", "Albania", 35)], TABLE, "")).toEqual([row("ALB", "Albania", 35)]);
  });

  it("should name each distinct reading once in the refusal", () => {
    expect(() => onePlaceRow([row("ALB", "Albania", 30), row("ALB", "Albania", 30), row("ALB", "Albania", 35.7)], TABLE, "")).toThrow("(Albania: 30 and 35.7)");
  });

  it("should refuse two readings of one place, naming the year column and the takeaway's year", () => {
    expect(() => onePlaceRow([row("ALB", "Albania", 30), row("ALB", "Albania", 35.7)], TABLE, "In 2025 women held 46 per cent")).toThrow(/=== "year"\)\] === 2025/);
  });
});

// sealed2-wp-europe-map seeded (12B on Osaurus, 2026-11-26): the beat's limits said "across ${rows.length} countries",
// counted before its rows were one per place — "across 15314 countries" printed under a map of 50.
describe("a count of the beat's rows in its prose", () => {
  it("should be the number of places the map draws", () => {
    expect(rowCountSaid(["Women's share of seats in 2025, across 15314 countries."], 15314, 50)).toEqual(["Women's share of seats in 2025, across 50 countries."]);
  });

  it("should read a grouped count", () => {
    expect(rowCountSaid(["across 15,314 countries"], 15314, 50)).toEqual(["across 50 countries"]);
  });

  it("should leave a count that is the places drawn", () => {
    expect(rowCountSaid(["across 50 countries"], 50, 50)).toEqual(["across 50 countries"]);
  });

  it("should leave a figure that counts no place", () => {
    expect(rowCountSaid(["15314 is the row total; 46 per cent in Iceland"], 15314, 50)).toEqual(["15314 is the row total; 46 per cent in Iceland"]);
  });
});

// The same render printed "Iceland 46 %" beside "Finland 45.5 %".
describe("a map's labels printed together", () => {
  it("should print a whole reading at the others' decimals", () => {
    const values = [46, 45.5, 14.7, 15.6];
    const format = mapFormat((v: number) => `${v} %`, ["In 2025 women held 46 per cent in Iceland and 45.5 per cent in Finland."], values);
    expect(values.map(format)).toEqual(["46.0 %", "45.5 %", "14.7 %", "15.6 %"]);
  });

  // The rerun's legend read "< 15 %", "15 % – 25.0 %", "≥ 45.0 %": the breaks that are also a place's value took its
  // decimal, the others did not.
  it("should print the class breaks together at one precision", () => {
    const values = [46, 45.5, 25, 14.7];
    const format = mapFormat((v: number) => `${v} %`, ["Iceland 46, Finland 45.5."], values, [15, 25, 35, 45]);
    expect([15, 25, 35, 45].map(format)).toEqual(["15.0 %", "25.0 %", "35.0 %", "45.0 %"]);
  });

  it("should leave whole breaks whole when no break is a padded value", () => {
    const values = [46, 45.5, 14.7];
    const format = mapFormat((v: number) => `${v} %`, ["Iceland 46, Finland 45.5."], values, [15, 30]);
    expect([15, 30].map(format)).toEqual(["15 %", "30 %"]);
  });
});
