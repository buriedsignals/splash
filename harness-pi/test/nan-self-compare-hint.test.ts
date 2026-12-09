// sealed6-gr-debt-change (gemma-4-12b, 2026-12-09): `table.columns.findIndex((c) => c.name === c)` — the arrow's c shadows
// the column name it meant to compare, the index is -1, every sum is NaN, and three renders refused "prints NaN" with no
// line named. The refusal now names the line.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { applyStoryboard } = await import(join(import.meta.dir, "..", "craft", "_shared", "guards.mjs"));
const here = mkdtempSync(join(tmpdir(), "nan-hint-"));
afterAll(() => rmSync(here, { recursive: true, force: true }));
writeFileSync(join(here, "beat.mjs"), "const ok = 1;\nconst i = cols.map((c) => table.columns.findIndex((c) => c.name === c));\n");
const refusal = () => {
  try {
    applyStoryboard({ title: "Debt rose by NaN", limits: "", source: "S" }, here);
  } catch (e) {
    return String((e as Error).message);
  }
  return "";
};

describe("a printed NaN from a shadowed comparison", () => {
  it("should name the beat line that compares a value with itself", () => {
    expect(refusal()).toMatch(/beat\.mjs line 2: .*\(c\) => c\.name === c/);
  });
});
