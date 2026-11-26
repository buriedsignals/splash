import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertNamedAggregatesDrawn } from "../craft/_shared/guards.mjs";
import { dataSummary } from "../src/data-summary.ts";

// sealed2-fr-world-halved (Qwen3.5-9B on Osaurus, 2026-11-26): the comparison named "Africa and Asia", the prompt said
// to keep those aggregates, the beat filtered on codes it guessed (OWID_AS for OWID_ASI) and drew World and Africa
// only, under an eyebrow and a toggle reading "all three series".
const table = {
  columns: [
    { name: "entity", type: "string" },
    { name: "code", type: "string" },
    { name: "year", type: "number" },
    { name: "rate", type: "number" },
  ],
  rows: [
    ["South Korea", "KOR", 1950, 5.9],
    ["South Korea", "KOR", 2023, 0.72],
    ["Niger", "NER", 1950, 7.3],
    ["Niger", "NER", 2023, 6.1],
    ["France", "FRA", 1950, 2.9],
    ["France", "FRA", 2023, 1.6],
    ["Japan", "JPN", 1950, 3.7],
    ["Japan", "JPN", 2023, 1.2],
    ["Peru", "PER", 1950, 6.9],
    ["Peru", "PER", 2023, 1.9],
    ["Africa", "OWID_AFR", 1950, 6.6],
    ["Africa", "OWID_AFR", 2023, 4.06],
    ["Asia", "OWID_ASI", 1950, 5.8],
    ["Asia", "OWID_ASI", 2023, 1.9],
    ["World", "OWID_WRL", 1950, 4.85],
    ["World", "OWID_WRL", 2023, 2.25],
  ],
};
const story = (fields: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), "named-agg-"));
  const here = join(root, "beats", "1");
  mkdirSync(here, { recursive: true });
  writeFileSync(join(here, "data.json"), JSON.stringify(table));
  const front = Object.entries(fields).map(([k, v]) => `${k}: "${v}"`).join("\n");
  writeFileSync(join(root, "STORYBOARD.md"), `---\n${front}\n---\n`);
  return here;
};
const WORLD = {
  takeaway: "The world's fertility rate more than halved between 1950 and 2023.",
  subject: "the world's fertility rate",
  comparison: "Africa and Asia as Our World in Data groups them, on the same axis",
};

describe("aggregates the storyboard names, drawn", () => {
  it("should refuse a line missing an aggregate the comparison names", () => {
    expect(() => assertNamedAggregatesDrawn(["World", "Africa"], story(WORLD))).toThrow(/"Asia"/);
  });

  it("should accept a line drawing every aggregate named", () => {
    expect(() => assertNamedAggregatesDrawn(["World", "Africa", "Asia"], story(WORLD))).not.toThrow();
  });

  it("should not ask for an aggregate only the takeaway mentions", () => {
    const fields = { takeaway: "South Korea's rate, the world's lowest, fell to 0.72.", subject: "South Korea", comparison: "France and Niger" };
    expect(() => assertNamedAggregatesDrawn(["South Korea", "France", "Niger"], story(fields))).not.toThrow();
  });
});

describe("the data summary's filter, with aggregates the storyboard names", () => {
  it("should keep the named aggregates by name in the filter it gives", () => {
    const path = join(story(WORLD), "data.json");
    expect(dataSummary(path, `${WORLD.subject} ${WORLD.comparison}`)).toContain(
      `|| ["Africa","Asia","World"].includes(row[table.columns.findIndex((c) => c.name === "entity")])`,
    );
  });
});
