// sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-10): beat.mjs reassigned two consts ("This assignment will throw
// because "germany" is a constant") and the gesture craft stopped at its 15-minute cap. The value that works is one:
// the declaration becomes let.
import { describe, expect, it } from "bun:test";
import { repairSyntax } from "../src/tools/syntax-repair.ts";

const BEAT = `const rows = [];
const germany = { name: "A", value: 1 };
const aggregated = rows.filter((r) => r);
germany = { name: "Niemcy", value: 2 };
aggregated = aggregated.filter((r) => !r.name.includes("Niemcy"));
export default { rows, germany, aggregated };
`;

describe("a const the beat reassigns", () => {
  it("should declare each reassigned const with let", () => {
    expect(repairSyntax(BEAT)?.text).toContain("let germany = {");
  });
  it("should repair every reassigned const, not only the first", () => {
    expect(repairSyntax(BEAT)?.text).toContain("let aggregated = rows");
  });
  it("should leave a const that is never reassigned", () => {
    expect(repairSyntax(BEAT)?.text).toContain("const rows = [];");
  });
});
