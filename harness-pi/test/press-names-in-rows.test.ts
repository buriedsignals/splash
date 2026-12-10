// sealed6-syria-refugees-flow rerun (Qwen3.5-9B, 2026-12-10): the delivered scrolly named a host « Netherlands (Kingdom
// of the) », UNHCR's own form, copied from data.json. A beat reads a table's country names in the press form.
import { describe, expect, it } from "bun:test";
import { nameRows } from "../src/named-rows.mjs";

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
