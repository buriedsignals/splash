// sealed6-pl-exports-partners (qwen3.5-9b, run 16): beat.mjs summed Germany with `if (year !== 2024 && partner !==
// "Niemcy") continue;` — && for || — so the drawn "Niemcy" took in other years' and partners' rows; refused, it was told
// to "map each row to / 1e9", which was not what was wrong. The refusal names the drawn row and the cell it should be.
import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHeadlineNumbersDrawn } from "../craft/_shared/guards.mjs";

const dataPath = join(mkdtempSync(join(tmpdir(), "drawn-row-")), "data.json");
writeFileSync(
  dataPath,
  JSON.stringify({
    columns: [{ name: "partner_pl" }, { name: "year" }, { name: "exports_usd" }],
    rows: [["Niemcy", 2024, 102929212719], ["Niemcy", 2023, 98000000000], ["Czechy", 2024, 23189556981], ["Francja", 2024, 254214417461]],
  }),
);
const TITLE = "W 2024 roku Niemcy kupiły 27,1 % polskiego eksportu: 102,9 mld USD.";

describe("a title figure that is a drawn row's cell, drawn with another value", () => {
  it("should name the drawn row and the cell it should hold", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(TITLE, [478.3, 23.19, 254.21], "parts", dataPath, { named: [{ name: "Niemcy", value: 478.3 }, { name: "Czechy", value: 23.19 }, { name: "Francja", value: 254.21 }] }),
    ).toThrow(/year = 2024.*drawn "Niemcy" is 478\.3/);
  });
});

// The kits that pass no names (183 render-beat.mjs): the row the title names, held by no drawn mark at any scale.
describe("a title figure that is the named row's cell, with no names passed", () => {
  it("should name the row and the filter to check", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [478.3, 23.19, 254.21], "parts", dataPath)).toThrow(/row where partner_pl = "Niemcy", year = 2024.*no drawn/);
  });
});
