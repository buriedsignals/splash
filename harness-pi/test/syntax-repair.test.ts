import { describe, expect, it } from "bun:test";
import { repairSyntax } from "../src/tools/syntax-repair.ts";

const parses = (text: string) => {
  try {
    new Bun.Transpiler({ loader: "js" }).transformSync(text);
    return true;
  } catch {
    return false;
  }
};

// Each broken line is one the students wrote in the 2026-11-21 repair replay.
describe("a beat.mjs that does not parse", () => {
  it("should close a call left open before its semicolon (stacked-bar)", () => {
    const text = "const TO = 2024;\nconst b = lowCarbon(table.rows.find((r) => r[0] === e && Number(r[1]) === TO);\nexport default { b };\n";
    expect(parses(repairSyntax(text)?.text ?? "(")).toBe(true);
  });

  it("should close an object the file ends inside (proportional-symbol)", () => {
    const text = "export default {\n  title: [\"a\"],\n  copy: {\n    x: 1,\n  },\n";
    expect(parses(repairSyntax(text)?.text ?? "(")).toBe(true);
  });

  it("should read a regex written with a space before its flags and mojibake inside (dot-strip)", () => {
    const text = 'const f = (n) => n.toLocaleString("fr-FR").replace(/[â\u0080¯Â ]/ g, " ");\nexport default { f };\n';
    const out = repairSyntax(text)?.text ?? "";
    expect(out).toContain('/[  ]/g');
  });

  it("should drop a stray backtick that left the next template open (population-pyramid)", () => {
    const text = "export default {\n  title: [`Les femmes vivent plus longtemps``],\n  foldPill: (f) => `les ${f.name}`,\n};\n";
    const out = repairSyntax(text)?.text ?? "";
    expect(out).toContain("foldPill: (f) => `les ${f.name}`");
  });

  it("should keep the template the stray backtick sat beside", () => {
    const text = "export default {\n  title: [`Les femmes vivent plus longtemps``],\n  foldPill: (f) => `les ${f.name}`,\n};\n";
    expect(repairSyntax(text)?.text).toContain("[`Les femmes vivent plus longtemps`]");
  });

  it("should say what it changed", () => {
    const text = "const TO = 2024;\nconst b = f(g(1);\nexport default { b };\n";
    expect(repairSyntax(text)?.did.join(" ")).toMatch(/line 2/);
  });

  it("should keep the copy with export default when beat.mjs holds the beat twice (dumbbell)", () => {
    const draft = 'import { readFileSync } from "node:fs";\nconst rows = JSON.parse(readFileSync("data.json", "utf8"));\nconst x = 1;\n';
    const whole = 'import { readFileSync } from "node:fs";\nconst rows = JSON.parse(readFileSync("data.json", "utf8"));\nconst x = 2;\nexport default { x };\n';
    expect(repairSyntax(draft + whole)?.text).toBe(whole);
  });

  it("should leave a file that parses alone", () => {
    expect(repairSyntax("export default {};\n")).toBeNull();
  });

  it("should give up on prose written outside any string, where no small edit parses", () => {
    const text = "export default {\n  title: [\n    Coal is 12 % of the six countries' electricity\n  ],\n};\n";
    expect(repairSyntax(text)).toBeNull();
  });
});

describe("the render step", () => {
  it("should write the repaired beat.mjs and say so", async () => {
    const { repairBeatSyntax } = await import("../src/tools/run.ts");
    const { mkdtempSync, writeFileSync, readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const file = join(mkdtempSync(join((await import("node:os")).tmpdir(), "syntax-")), "beat.mjs");
    writeFileSync(file, "const TO = 2024;\nconst b = f(g(1);\nexport default { b };\n");
    const said = repairBeatSyntax(file);
    expect([parses(readFileSync(file, "utf8")), /the harness repaired/.test(said)]).toEqual([true, true]);
  });
});
