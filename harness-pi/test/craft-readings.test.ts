import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readingsOf } from "../craft/_shared/readings.mjs";

// sealed6-pl-mix-change run 7 (12B, 2026-12-02): every waterfall example read one column per source ("Coal", "Gas"),
// and the story's data held one ROW per source and year (source, group, year, generation_twh). The 12B copied the
// example, "data.json has no column Coal", and three craft rounds ended with no render.
const SOURCES = ["Other renewables", "Bioenergy", "Solar", "Wind", "Hydropower", "Nuclear", "Gas", "Oil", "Coal"];
const BY_YEAR: Record<number, number[]> = {
  2015: [5, 50, 38, 79, 19, 92, 62, 6, 283],
  2024: [5, 36, 72, 136, 22, 0, 77, 4, 139],
};
const wide = {
  columns: [{ name: "Year", type: "number" }, ...SOURCES.map((name) => ({ name, type: "number" }))],
  rows: Object.entries(BY_YEAR).map(([y, v]) => [Number(y), ...v]),
};
const long = {
  columns: [
    { name: "source", type: "text" },
    { name: "group", type: "text" },
    { name: "year", type: "number" },
    { name: "generation_twh", type: "number" },
  ],
  rows: Object.entries(BY_YEAR).flatMap(([y, v]) => SOURCES.map((s, i) => [s, "g", Number(y), v[i]])),
};

describe("a reading by year and name", () => {
  it("should read a row per source as it reads a column per source", () => {
    expect(readingsOf(long).sum(2024, ["Coal", "Solar"])).toBe(readingsOf(wide).sum(2024, ["Coal", "Solar"]));
  });
  it("should keep only the rows a filter names", () => {
    const t = { columns: [{ name: "Code", type: "text" }, ...wide.columns], rows: [["FRA", 2024, ...BY_YEAR[2015]!], ...wide.rows.map((r) => ["DEU", ...r])] };
    expect(readingsOf(t, { Code: "DEU" }).at(2024, "Coal")).toBe(139);
  });
  it("should name the number columns when a long table holds more than one", () => {
    const t = { columns: [...long.columns, { name: "share", type: "number" }], rows: long.rows.map((r) => [...r, 1]) };
    expect(() => readingsOf(t).at(2024, "Coal")).toThrow(/generation_twh, share/);
  });
});

const roots: string[] = [];
afterAll(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));
const KITS = readdirSync(join(import.meta.dirname, "..", "craft"))
  .filter((f) => !f.startsWith("_"))
  .flatMap((format) => ["waterfall-bridge", "waterfall-bridge.gestures"].map((kit) => `${format}/${kit}`))
  .filter((k) => {
    try {
      readdirSync(join(import.meta.dirname, "..", "craft", k));
      return true;
    } catch {
      return false;
    }
  });

describe("every waterfall example", () => {
  for (const kit of KITS)
    it(`should draw a row per source as it draws a column per source in ${kit}`, async () => {
      const beatOf = async (table: { columns: { name: string; type: string }[]; rows: unknown[][] }) => {
        const dir = mkdtempSync(join(tmpdir(), "waterfall-layout-"));
        roots.push(dir);
        cpSync(join(import.meta.dirname, "..", "craft", "_shared"), dir, { recursive: true });
        cpSync(join(import.meta.dirname, "..", "craft", kit), dir, { recursive: true });
        const coded = { columns: [{ name: "Code", type: "text" }, ...table.columns], rows: table.rows.map((r) => ["DEU", ...r]) };
        writeFileSync(join(dir, "data.json"), JSON.stringify(coded));
        return JSON.stringify((await import(join(dir, "beat.example.mjs"))).default);
      };
      expect(await beatOf(long)).toBe(await beatOf(wide));
    });
});
