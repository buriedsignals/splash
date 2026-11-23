import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreNodeImports } from "../src/tools/run.ts";

// gx-flow-map, Gemma 12B repair replay (2026-11-23): a whole-file rewrite dropped the two import lines, and
// "readFileSync is not defined" came back for 2 439 s of edits. The names and their modules are known.
const beat = (text: string) => {
  const file = join(mkdtempSync(join(tmpdir(), "splash-imports-")), "beat.mjs");
  writeFileSync(file, text);
  return file;
};
const BODY = 'const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));\nexport default { table };\n';

describe("node imports a rewrite dropped", () => {
  it("should restore the imports of readFileSync and join", () => {
    const file = beat(BODY);
    restoreNodeImports(file);
    const text = readFileSync(file, "utf8");
    expect(text.startsWith('import { readFileSync } from "node:fs";\nimport { join } from "node:path";\n')).toBe(true);
  });

  it("should leave a beat that imports them unchanged", () => {
    const src = `import { readFileSync } from "node:fs";\nimport { join } from "node:path";\n${BODY}`;
    const file = beat(src);
    expect(restoreNodeImports(file)).toBe("");
  });

  it("should not import a name the beat defines itself", () => {
    const src = `const join = (a, b) => a + b;\nimport { readFileSync } from "node:fs";\n${BODY}`;
    const file = beat(src);
    expect(restoreNodeImports(file)).toBe("");
  });

  it("should not take a method call for a bare name", () => {
    const file = beat('const s = ["a"].join(", ");\nexport default { s };\n');
    expect(restoreNodeImports(file)).toBe("");
  });
});
