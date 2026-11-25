import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { errorText, importBeat } from "../craft/_shared/guards.mjs";

async function loadError(source: string) {
  const dir = mkdtempSync(join(tmpdir(), "splash-null-"));
  writeFileSync(join(dir, "beat.mjs"), source);
  try {
    await import(join(dir, "beat.mjs"));
  } catch (e) {
    return errorText(e);
  }
  throw new Error("beat.mjs loaded");
}

// sealed2-fr-europe-lowest run 11 (Qwen3.5-9B on Osaurus, 2026-11-25): rows was built by a .map that returned null for
// aggregates, then rows.find((r) => r.key === "UKR") threw "null is not an object (evaluating 'r.key')"; the refusal
// gave only the generic reading hint, and Qwen read data.json twice and rewrote the beat without the fix.
const SKIPPING = [
  'const data = [["Europe", "OWID_EUR"], ["Ukraine", "UKR"]];',
  "const rows = data.map((r) => {",
  "  if (!/^[A-Z]{3}$/.test(r[1])) return null;",
  "  return { key: r[1], name: r[0] };",
  "});",
  'const ukraine = rows.find((r) => r.key === "UKR");',
  "export default { rows };",
  "",
].join("\n");

describe("a field read on a null item of a list in beat.mjs", () => {
  it("should name the list that holds null", async () => {
    expect(await loadError(SKIPPING)).toMatch(/rows holds null/);
  });
  it("should name the line of the .map that returns null", async () => {
    expect(await loadError(SKIPPING)).toMatch(/\.map on line 2 returns null/);
  });
  it("should give .filter(Boolean) as the value that works", async () => {
    expect(await loadError(SKIPPING)).toMatch(/a value that works: end that \.map with \.filter\(Boolean\)/);
  });
  it("should still drop nulls when nothing in the list's definition returns null", async () => {
    const out = await loadError(['const rows = [null, { key: "A" }];', 'const a = rows.find((r) => r.key === "A");', "export default {};", ""].join("\n"));
    expect(out).toMatch(/rows holds null[^]*\.filter\(Boolean\)/);
  });
});

describe("a refusal that already names the throwing line", () => {
  it("should name that line once", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-null-"));
    writeFileSync(join(dir, "beat.mjs"), SKIPPING);
    const out = await importBeat(dir).then(
      () => "",
      (e: Error) => e.message,
    );
    expect(out.match(/beat\.mjs line 6/g)?.length).toBe(1);
  });
});

describe("a refusal that names the throwing line without its text", () => {
  it("should still quote the line", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-bare-"));
    writeFileSync(join(dir, "beat.mjs"), "const f = () => codes.has(1);\nconst x = f();\nexport default {};\n");
    const out = await importBeat(dir).then(
      () => "",
      (e: Error) => e.message,
    );
    expect(out).toContain("(beat.mjs line 1: const f = () => codes.has(1);)");
  });
});
