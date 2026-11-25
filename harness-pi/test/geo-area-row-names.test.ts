import { describe, expect, it } from "bun:test";
import { namesFromData } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed2-fr-europe-lowest (Qwen3.5-9B, Osaurus, 2026-11-25): the beat wrote { key: code, name: code } ("name will be
// looked up later"), and the map's name gesture printed "MLT 1.10 children" where a reader needed "Malta".
const table = {
  columns: [{ name: "Entity", type: "string" }, { name: "Code", type: "string" }, { name: "Year", type: "number" }, { name: "Rate", type: "number" }],
  rows: [["Malta", "MLT", 2023, 1.1], ["Ukraine", "UKR", 2023, 0.98], ["Spain", "ESP", 2023, 1.12]],
};

describe("a row named by its code", () => {
  it("should take the place's name from data.json", () => {
    const rows = [{ key: "MLT", name: "MLT", value: 1.1 }];
    namesFromData(rows, table);
    expect(rows[0].name).toBe("Malta");
  });

  it("should keep a name the beat wrote", () => {
    const rows = [{ key: "UKR", name: "l'Ukraine", value: 0.98 }];
    namesFromData(rows, table);
    expect(rows[0].name).toBe("l'Ukraine");
  });

  it("should leave the code when data.json names nothing for it", () => {
    const rows = [{ key: "FRA", name: "FRA", value: 1.6 }];
    namesFromData(rows, table);
    expect(rows[0].name).toBe("FRA");
  });
});
