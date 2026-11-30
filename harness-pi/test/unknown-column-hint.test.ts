import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unknownColumnHint } from "../src/tools/run.ts";

// gx-area-and-stacked-area repair replay, 26B on Osaurus (2026-11-24): beat.mjs read col("Value") on a data.json whose
// measure is "Annual CO₂ emissions"; findIndex gave -1, every value was NaN, and the NaN refusal never named the
// column. The teacher sent the same edit ten times.
function beatDir(beat: string) {
  const dir = mkdtempSync(join(tmpdir(), "splash-unknowncol-"));
  writeFileSync(join(dir, "data.json"), JSON.stringify({ columns: [{ name: "Entity" }, { name: "Year" }, { name: "Annual CO₂ emissions" }], rows: [] }));
  writeFileSync(join(dir, "beat.mjs"), beat);
  return dir;
}

describe("unknownColumnHint", () => {
  it("should name the column data.json does not have", () => {
    expect(unknownColumnHint(beatDir('const v = r[col("Value")];\n'))).toContain('"Value" is not a column of data.json');
  });
  it("should list the columns it has", () => {
    expect(unknownColumnHint(beatDir('const v = r[col("Value")];\n'))).toContain('"Annual CO₂ emissions"');
  });
  it("should catch a lookup by name comparison", () => {
    expect(unknownColumnHint(beatDir('const i = data.columns.findIndex((c) => c.name === "Value");\n'))).toContain('"Value"');
  });
  it("should say nothing when every looked-up column exists", () => {
    expect(unknownColumnHint(beatDir('const v = r[col("Year")] + r[col("Annual CO₂ emissions")];\n'))).toBe("");
  });
  // sealed2-fr-korea-lowest rerun k (12B, Osaurus, 2026-11-25): find(r => r.name === "South Korea") on rows the beat had
  // already mapped to { name, value } was called a missing column, and a refusal about a note carried a false lead.
  it("should not call a row's name compared outside a columns lookup a column", () => {
    expect(unknownColumnHint(beatDir('const sk = rows.find((r) => r.name === "Entity" || r.name === "South Korea");\n'))).toBe("");
  });
  it("should still catch a name comparison inside a columns.find", () => {
    expect(unknownColumnHint(beatDir('const c = data.columns.find((k) => k.name === "Value");\n'))).toContain('"Value"');
  });
  // sealed5-cc-oceanie (Qwen3.5-9B, Osaurus, 2026-11-30): the kit's own comment above col() reads
  // `[col("a"), col("b")].map(col) is harmless`, and every refusal of the beat carried "a", "b" as missing columns.
  it("should not read a column lookup written in a comment", () => {
    expect(unknownColumnHint(beatDir('// [col("a"), col("b")].map(col) is harmless\nconst v = r[col("Year")];\n'))).toBe("");
  });
  it("should still read a lookup after a URL in a string", () => {
    expect(unknownColumnHint(beatDir('const u = "https://x.org"; const v = r[col("Value")];\n'))).toContain('"Value"');
  });
});
