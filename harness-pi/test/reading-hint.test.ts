import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readingHint } from "../craft/_shared/guards.mjs";

function beat(columns: { name: string; type: string }[], rows: unknown[][]) {
  const dir = mkdtempSync(join(tmpdir(), "reading-hint-"));
  writeFileSync(join(dir, "data.json"), JSON.stringify({ columns, rows }));
  return readingHint(dir) as string;
}

// sealed2-fr-europe-lowest run 10 (Qwen3.5-9B on Osaurus, 2026-11-25): the refusal's reading example drew
// value: Number(r[col("year")]) — the first numeric column was the year, not the fertility rate.
describe("the reading hint", () => {
  const long = () =>
    beat(
      [
        { name: "entity", type: "text" },
        { name: "code", type: "text" },
        { name: "year", type: "number" },
        { name: "fertility_rate_hist", type: "number" },
      ],
      [
        ["Malta", "MLT", 2022, 1.15],
        ["Malta", "MLT", 2023, 1.1],
        ["Ukraine", "UKR", 2023, 0.98],
      ],
    );

  it("should read the value from the measure, not from the year", () => {
    expect(long()).toContain('value: Number(r[col("fertility_rate_hist")])');
  });

  it("should keep one year when the table has a year column", () => {
    expect(long()).toContain('.filter((r) => r[col("year")] === 2023)');
  });

  it("should say the year kept is the one the takeaway names", () => {
    expect(long()).toMatch(/the year the takeaway names/);
  });

  it("should add no year filter to a table without one", () => {
    expect(
      beat(
        [
          { name: "country", type: "text" },
          { name: "share", type: "number" },
        ],
        [["France", 0.4]],
      ),
    ).not.toContain(".filter(");
  });
});

// sealed2-fr-france-italie run 5 (Qwen3.5-9B on Osaurus, 2026-11-26): the harness had just moved the beat to entity_fr, and
// every refusal's reading example still read names from entity.
describe("the reading hint on a page in another language", () => {
  it("should read names from the page-language column the analyst added", () => {
    const hint = beat(
      [
        { name: "entity", type: "text" },
        { name: "year", type: "number" },
        { name: "rate", type: "number" },
        { name: "entity_fr", type: "text" },
      ],
      [["Italy", 2023, 1.2, "Italie"]],
    );
    expect(hint).toContain('name: r[col("entity_fr")]');
  });
});
