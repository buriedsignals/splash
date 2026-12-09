// sealed6-ca-electricity-mix (qwen3.5-9b, 2026-12-09): `value: Number(r[col("generation_twh")])) })` — one ")" too many
// closed the arrow's object early; the repair could only ADD the closer the parser expected, and Qwen rewrote the line
// the same way three times. A stray closer at the error is removed when the file then parses. Bun's error offset is in
// UTF-8 bytes, so a repair after a Greek or accented character used to land characters early.
import { describe, expect, it } from "bun:test";
import { join } from "node:path";

const { repairSyntax } = await import(join(import.meta.dir, "..", "src", "tools", "syntax-repair.ts"));
const line = `const rows = data.rows.map((r) => ({ name: r[0], value: Number(r[col("generation_twh")])) }));\n`;

describe("a stray closer", () => {
  it("should be removed when the file then parses", () => {
    expect(repairSyntax(line)?.text).toBe(`const rows = data.rows.map((r) => ({ name: r[0], value: Number(r[col("generation_twh")]) }));\n`);
  });
  it("should be removed at its own place after accented text", () => {
    const greek = `// Δημόσιο χρέος, éléctricité\n${line}`;
    expect(repairSyntax(greek)?.text).toBe(`// Δημόσιο χρέος, éléctricité\nconst rows = data.rows.map((r) => ({ name: r[0], value: Number(r[col("generation_twh")]) }));\n`);
  });
});

describe("a missing closer after accented text", () => {
  it("should be added at the place the parser names", () => {
    expect(repairSyntax(`// Ελλάδα\nconst x = f(g(1);\n`)?.text).toBe(`// Ελλάδα\nconst x = f(g(1));\n`);
  });
});
