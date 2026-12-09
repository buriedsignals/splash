// sealed6-ca-interprovincial-flow (qwen3.5-9b, 2026-12-09): the beat summed EVERY origin's rows into each destination
// and drew the sums as bands out of Ontario — "Alberta 78k" where data.json holds Ontario → Alberta 27,623. The headline
// was right, so the run passed as faithful with a map of false figures. A band out of the origin carries what the table
// holds for that origin and destination.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { flowsAgainstTable } from "../craft/_shared/flow-table.mjs";

const here = mkdtempSync(join(tmpdir(), "flows-table-"));
afterAll(() => rmSync(here, { recursive: true, force: true }));
writeFileSync(join(here, "data.json"), JSON.stringify({
  columns: [{ name: "origin_code" }, { name: "destination_code" }, { name: "year" }, { name: "people" }],
  rows: [
    ["CA-ON", "CA-AB", 2025, 27623], ["CA-BC", "CA-AB", 2025, 30000], ["CA-QC", "CA-AB", 2025, 20438],
    ["CA-ON", "CA-BC", 2025, 21000], ["CA-AB", "CA-BC", 2025, 40000],
    ["CA-ON", "CA-QC", 2025, 15000], ["CA-ON", "CA-QC", 2024, 14000],
  ],
}));

describe("a flow out of the origin", () => {
  it("should pass when it carries the table's origin-to-destination reading", () => {
    expect(() => flowsAgainstTable({ origin: "CA-ON", flows: [{ iso: "CA-AB", value: 27623 }, { iso: "CA-BC", value: 21000 }, { iso: "CA-QC", value: 15000 }] }, here)).not.toThrow();
  });
  it("should pass when it sums the pair's rows over the years", () => {
    expect(() => flowsAgainstTable({ origin: "CA-ON", flows: [{ iso: "CA-QC", value: 29000 }] }, here)).not.toThrow();
  });
  it("should refuse a sum of every origin's rows, naming the pair's reading", () => {
    expect(() => flowsAgainstTable({ origin: "CA-ON", flows: [{ iso: "CA-AB", name: "Alberta", value: 78061 }, { iso: "CA-BC", value: 21000 }] }, here)).toThrow(/27,?623/);
  });
  it("should leave a table without an origin column alone", () => {
    expect(() => flowsAgainstTable({ origin: "UKR", flows: [{ iso: "DEU", value: 5 }] }, here)).not.toThrow();
  });
});
