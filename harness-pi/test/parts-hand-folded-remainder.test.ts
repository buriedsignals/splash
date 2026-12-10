// sealed6-pl-exports-partners (qwen3.5-9b, run 15): under "Niemcy kupiły 27,1 % … 102,9 mld USD z 380,3 mld USD" the donut
// drew Germany and "Pozostali partnerzy", the other 226 partners summed by hand, and was refused three times as drawing
// "1 of the 227 rows". A part that is not a row and holds exactly the rows left out is those rows, folded.
import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertPanelsAccounted } from "../craft/_shared/guards.mjs";

const here = mkdtempSync(join(tmpdir(), "folded-"));
writeFileSync(
  join(here, "data.json"),
  JSON.stringify({
    columns: [{ name: "partner", type: "text" }, { name: "exports_usd", type: "number" }],
    rows: [["Germany", 102929212719], ["Czechia", 23189556981], ["France", 22000000000], ["Rest", 232214417461]],
  }),
);
const rest = 23189556981 + 22000000000 + 232214417461;

describe("parts with a remainder folded by hand", () => {
  it("should accept a part that holds every row left out", () => {
    expect(() => assertPanelsAccounted(["Germany", "Pozostali partnerzy"], here, {}, "parts", { values: [102929212719, rest] })).not.toThrow();
  });

  it("should accept the remainder drawn at the title's scale", () => {
    expect(() => assertPanelsAccounted(["Germany", "Pozostali partnerzy"], here, {}, "parts", { values: [102.929212719, rest / 1e9] })).not.toThrow();
  });

  it("should still refuse a remainder short of the rows left out", () => {
    expect(() => assertPanelsAccounted(["Germany", "Pozostali partnerzy"], here, {}, "parts", { values: [102929212719, rest / 2] })).toThrow(/1 of the 4 rows/);
  });
});
