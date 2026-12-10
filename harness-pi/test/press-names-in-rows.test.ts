// sealed6-syria-refugees-flow rerun (Qwen3.5-9B, 2026-12-10): the delivered scrolly named a host « Netherlands (Kingdom
// of the) », UNHCR's own form, copied from data.json. The analyst's table carries its country names in the press form.
import { describe, expect, it } from "bun:test";
import { pressNames } from "../src/named-rows.mjs";
const nameRows = (t: unknown) => pressNames(t, undefined).table;

const table = () =>
  nameRows({
    columns: [{ name: "coa_name" }, { name: "coa_iso" }, { name: "refugees" }],
    rows: [
      ["Netherlands (Kingdom of the)", "NLD", 1],
      ["Korea (Republic of)", "KOR", 2],
      ["Congo (Democratic Republic of the)", "COD", 3],
      ["Türkiye", "TUR", 4],
      ["Flow map (route and origin)", "XXX", 5],
    ],
  });
describe("a country name in the UN's qualified form", () => {
  it("should read as the press name", () => {
    expect(table().rows[0][0]).toBe("Netherlands");
  });
  it("should keep the country a bare stem would lose", () => {
    expect(table().rows[1][0]).toBe("South Korea");
  });
  it("should read the Congo the code names", () => {
    expect(table().rows[2][0]).toBe("DR Congo");
  });
  it("should leave a name with no qualifier as written", () => {
    expect(table().rows[3][0]).toBe("Türkiye");
  });
  it("should leave a parenthesis that names no country", () => {
    expect(table().rows[4][0]).toBe("Flow map (route and origin)");
  });
});

// The World Bank's forms, as sealed6-me-water-stress printed them: « Iran, Islamic Rep. 81.3 % ».
const wb = () =>
  nameRows({
    columns: [{ name: "Country Name" }, { name: "Country Code" }, { name: "v" }],
    rows: [
      ["Iran, Islamic Rep.", "IRN", 1],
      ["Egypt, Arab Rep.", "EGY", 2],
      ["Korea, Rep.", "KOR", 3],
      ["Congo, Dem. Rep.", "COD", 4],
      ["Gambia, The", "GMB", 5],
      ["Venezuela, RB", "VEN", 6],
    ],
  });
describe("a country name in the World Bank's comma form", () => {
  it("should read as the press name", () => {
    expect(wb().rows.map((r: unknown[]) => r[0])).toEqual(["Iran", "Egypt", "South Korea", "DR Congo", "Gambia", "Venezuela"]);
  });
});
