import { describe, expect, it } from "bun:test";
import { onePlaceRow } from "../craft/_shared/gesture-geo-area-run.mjs";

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

  it("should refuse two readings of one place, naming the year column and the takeaway's year", () => {
    expect(() => onePlaceRow([row("ALB", "Albania", 30), row("ALB", "Albania", 35.7)], TABLE, "In 2025 women held 46 per cent")).toThrow(/=== "year"\)\] === 2025/);
  });
});
