// sealed6-gr-debt-change (gemma-4-12b, 2026-12-09): a syntax error on a Greek line reached the model as "ÏÎ·Î½ Î±ÏÏÎ®" —
// Bun hands a build error's lineText decoded as latin-1 and its column in bytes, so the refusal quoted mojibake and
// cut its excerpt at the wrong place. The refusal quotes the line as the file writes it.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { errorText } = await import(join(import.meta.dir, "..", "craft", "_shared", "guards.mjs"));
const here = mkdtempSync(join(tmpdir(), "utf8-refusal-"));
afterAll(() => rmSync(here, { recursive: true, force: true }));
writeFileSync(join(here, "beat.mjs"), "const a = 1;\nconst t = `Από το ${a {} δισ.`;\n");
let text = "";
try {
  await import(join(here, "beat.mjs"));
} catch (e) {
  text = errorText(e);
}

describe("a syntax refusal on a line in Greek", () => {
  it("should quote the line in Greek", () => {
    expect(text).toContain("Από το");
  });
  it("should quote no mojibake", () => {
    expect(text).not.toMatch(/Î|Ï/);
  });
});
