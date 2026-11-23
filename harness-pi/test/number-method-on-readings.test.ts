import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { errorText } from "../craft/_shared/guards.mjs";

// gx-scatter-and-bubble scrolly, Gemma 12B (2026-11-23): the student copied the example's times(x) into a card with x
// replaced by r, the readings object; "r.toFixed is not a function" came back with no word on what r is, and five
// rewrites never touched it. The value that works is the reading the same line already uses: r.ratio.
const CONTRACT = "| `r.count` | how many countries |\n| `r.ratio` | `below.range ÷ above.range` — how many times narrower |\n";

function errorFor(card: string) {
  const dir = mkdtempSync(join(tmpdir(), "splash-readings-"));
  writeFileSync(join(dir, "CONTRACT.md"), CONTRACT);
  writeFileSync(join(dir, "beat.mjs"), `export default {\n  above: (r) => \`${card}\`,\n};\n`);
  return import(join(dir, "beat.mjs")).then((m) => {
    try {
      m.default.above({ count: 40, ratio: 2.96 });
    } catch (e) {
      return errorText(e);
    }
    throw new Error("the card ran");
  });
}

describe("a number method called on the readings object in a card", () => {
  it("should say that r is the readings object, not a number", async () => {
    expect(await errorFor("a \${r.ratio < 3.5 ? Number(r.toFixed(1)) : 3} times narrower band")).toContain("r is the readings object");
  });
  it("should give the reading the same line uses as the value that works", async () => {
    expect(await errorFor("a \${r.ratio < 3.5 ? Number(r.toFixed(1)) : 3} times narrower band")).toContain("a value that works: r.ratio.toFixed(1)");
  });
});
