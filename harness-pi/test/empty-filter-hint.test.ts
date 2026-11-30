import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importBeat } from "../craft/_shared/guards.mjs";

// sealed5-cc-indonesia-rise video (Qwen3.5-9B, Osaurus, 2026-11-30): the beat tested the country-code pattern on the
// entity column, every row failed it, pointsIndonesia came out empty and `lastId.t` threw on undefined. Three refusals
// answered with data.json's shape; none said the list was empty or which filter emptied it.
const data = {
  columns: [{ name: "entity", type: "text" }, { name: "code", type: "text" }, { name: "year", type: "number" }, { name: "pct", type: "number" }],
  rows: [["Indonesia", "IDN", 2000, 6], ["Indonesia", "IDN", 2024, 90], ["World", "", 2024, 74]],
};
const BEAT = [
  'import { readFileSync } from "node:fs";',
  'import { join } from "node:path";',
  'const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));',
  "const col = (n) => table.columns.findIndex((c) => c.name === n);",
  'const ENTITY = col("entity");',
  "const points = table.rows",
  '  .filter((r) => /^([A-Z]{3}|OWID_KOS)$/.test(r[ENTITY]) || ["World"].includes(r[ENTITY]))',
  '  .filter((r) => r[ENTITY] === "Indonesia")',
  "  .map((r) => ({ t: r[2], value: r[3] }));",
  "const lastId = points.at(-1);",
  "export default { alt: `to ${lastId.t}` };",
  "",
].join("\n");

async function refusal() {
  const dir = mkdtempSync(join(tmpdir(), "splash-empty-"));
  writeFileSync(join(dir, "data.json"), JSON.stringify(data));
  writeFileSync(join(dir, "beat.mjs"), BEAT);
  try {
    await importBeat(dir);
  } catch (e) {
    return String((e as Error).message);
  }
  throw new Error("beat.mjs loaded");
}

describe("a field read on an item taken from a list the beat's filters emptied", () => {
  it("should say the variable came from an empty list", async () => {
    expect(await refusal()).toMatch(/lastId is undefined: points\.at\(-1\) on a list that holds no row/);
  });
  it("should name the column whose values the pattern matches instead", async () => {
    expect(await refusal()).toMatch(/matches no value of column "entity" \(e\.g\. "Indonesia"\) but matches column "code" \(e\.g\. "IDN"\)/);
  });
  it("should give the column to test as the value that works", async () => {
    expect(await refusal()).toMatch(/a value that works: \.test\(r\[col\("code"\)\]\)/);
  });
});
