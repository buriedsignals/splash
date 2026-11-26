import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importBeat } from "../craft/_shared/guards.mjs";

// sealed2-wp-rwanda-top (Qwen3.5-9B on Osaurus, 2026-11-26): beat.mjs kept every year of data.json, 15314 rows in which
// "Cuba" stood once a year; the gesture marks matched 279 of them and 15 minutes went on words printed through each other.
const COLUMNS = [
  { name: "entity", type: "text" },
  { name: "code", type: "text" },
  { name: "year", type: "number" },
  { name: "share", type: "number" },
];
const DATA = [
  ["Rwanda", "RWA", 2024, 61.3],
  ["Rwanda", "RWA", 2025, 63.8],
  ["Cuba", "CUB", 2024, 53.4],
  ["Cuba", "CUB", 2025, 55.7],
];
const READ = `import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (n) => data.columns.findIndex((c) => c.name === n);`;
const beatDir = (rows: string) => {
  const dir = mkdtempSync(join(tmpdir(), "beat-rows-every-year-"));
  writeFileSync(join(dir, "data.json"), JSON.stringify({ columns: COLUMNS, rows: DATA }));
  writeFileSync(join(dir, "beat.mjs"), `${READ}\nconst rows = data.rows${rows}.map((r) => ({ name: r[col("entity")], value: r[col("share")] }));\nexport default { title: "Rwanda had the highest share in 2025", rows };\n`);
  return dir;
};

describe("a beat whose rows keep every year of data.json", () => {
  it("should refuse, naming the year filter to add", async () => {
    await expect(importBeat(beatDir(""))).rejects.toThrow('.filter((r) => r[col("year")] === 2025)');
  });

  it("should accept rows of one year", async () => {
    const beat = await importBeat(beatDir('.filter((r) => r[col("year")] === 2025)'));
    expect(beat.rows.length).toBe(2);
  });
});
