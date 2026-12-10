// sealed6-pl-exports-partners run 3 (12B, 2026-12-06): under "102,9 mld USD z 380,3 mld USD" the donut drew Comtrade's
// dollars divided by a thousand, and was told 102.9 and 380.3 were "computed from data.json (a share, a ratio)": they
// are Germany's cell and the column's total, written in billions.
import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHeadlineNumbersDrawn, scaleHint } from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "scale-hint-"));
const dataPath = join(dir, "data.json");
writeFileSync(
  dataPath,
  JSON.stringify({
    columns: [{ name: "partner" }, { name: "code" }, { name: "year" }, { name: "exports_usd" }],
    rows: [["Germany", "DEU", 2024, 102929212719], ["Czechia", "CZE", 2024, 23189556981], ["Rest", "XX", 2024, 254214417461]],
  }),
);

describe("a title figure written at another scale than data.json's", () => {
  it("should name the cell it is, divided by its power of ten", () => {
    expect(scaleHint([102.9], dataPath)).toContain(`"exports_usd" / 1e9`);
  });
  it("should name the column's total for a figure that is the whole", () => {
    expect(scaleHint([380.3], dataPath)).toContain("total");
  });
  it("should say nothing of a figure no scale explains", () => {
    expect(scaleHint([27.1], dataPath)).toBeUndefined();
  });
});

describe("the title refusal over marks drawn at the wrong scale", () => {
  it("should point at the scale rather than at a computed measure", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("W 2024 roku Niemcy kupiły 27,1 % polskiego eksportu towarów: 102,9 mld USD z 380,3 mld USD.", [102929212.7, 23189556.9, 254214417.4, 8.0], "parts", dataPath),
    ).toThrow(/\/ 1e9/);
  });
});

// Run 13 (qwen3.5-9b, 2026-12-10): the parts were drawn in billions but the unallocated rows were filtered out, so 380.3
// was missing and the hint still said "map each row to / 1e9" — the rows already were. The hint names the rows left out.
describe("a whole the title states over parts drawn at its scale but missing rows", () => {
  it("should name the rows the plate leaves out", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("W 2024 roku Niemcy kupiły 27,1 % polskiego eksportu towarów: 102,9 mld USD z 380,3 mld USD.", [102.929212719, 254.214417461], "parts", dataPath),
    ).toThrow(/leaves out "Czechia"/);
  });
});
