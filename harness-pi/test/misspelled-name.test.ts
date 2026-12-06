// sealed6-syria-refugees-flow (12B, 2026-12-06): beat.mjs defined REFUGEES and called REFUGUEES; the refusal said to
// define REFUGUEES, and four rewrites misspelled it again (REFUGUEES_IDX, REFUGUEES_COL) until the 15-minute cap.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { errorText } from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "misspelled-"));
const beat = join(dir, "beat.mjs");
writeFileSync(beat, "const REFUGEES = 3;\nconst rows = [REFUGUEES];\nexport default { rows };\n");
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const thrown = (name: string) => {
  const e = new ReferenceError(`${name} is not defined`);
  e.stack = `ReferenceError: ${name} is not defined\n    at ${beat}:2:15`;
  return e;
};

describe("a bare name one letter off a name beat.mjs defines", () => {
  it("should name the definition it misspells", () => {
    expect(errorText(thrown("REFUGUEES"))).toContain('beat.mjs defines REFUGEES: line 2 misspells it as REFUGUEES — write REFUGEES');
  });
  it("should keep the plain refusal for a name nothing resembles", () => {
    expect(errorText(thrown("format"))).not.toContain("misspells");
  });
});
