import { describe, expect, it } from "bun:test";
import { rowsInRegion } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed4-mo-europe-map (Qwen3.5-9B, 2026-11-29): the beat passed every country of the year under "the most in Europe",
// and the map drew the whole world. Reproduced on a synthetic table.
const rows = [
  { key: "MNE", name: "Montenegro", value: 207.2 },
  { key: "ALB", name: "Albania", value: 93 },
  { key: "USA", name: "United States", value: 110 },
  { key: "OWID_WRL", name: "World", value: 109 },
  { key: "BRA", name: "Brazil", value: 98 },
];

describe("rowsInRegion", () => {
  it("should keep only the region's places under a takeaway scoped to a region", () => {
    expect(rowsInRegion(rows, "Montenegro counted the most in Europe").kept.map((r) => r.key)).toEqual(["MNE", "ALB", "OWID_WRL"]);
  });

  it("should name the places outside the region", () => {
    expect(rowsInRegion(rows, "Montenegro counted the most in Europe").outside.map((r) => r.key)).toEqual(["USA", "BRA"]);
  });

  it("should keep every row under a takeaway about the world", () => {
    expect(rowsInRegion(rows, "Montenegro counted the most in the world").outside).toEqual([]);
  });

  it("should keep every row under a takeaway about a union inside a region", () => {
    const withMember = [...rows, { key: "FRA", name: "France", value: 105 }];
    expect(rowsInRegion(withMember, "France leads the European Union").outside).toEqual([]);
  });

  it("should keep every row when none of them is in the region", () => {
    expect(rowsInRegion(rows.slice(2), "the most in Europe").outside).toEqual([]);
  });
});

// sealed5-cc-oceanie (Qwen3.5-9B, Osaurus, 2026-11-30): the French takeaway names four countries and no region; the beat
// passed every country of data.json under the eyebrow "Cuisson · Océanie", and the hex grid drew the world.
describe("rowsInRegion in the story's language", () => {
  const oceania = [
    { key: "PNG", name: "Papouasie-Nouvelle-Guinée", value: 12 },
    { key: "AUS", name: "Australie", value: 100 },
    { key: "FRA", name: "France", value: 100 },
    { key: "HTI", name: "Haïti", value: 6 },
  ];
  it("should read a French region word in the takeaway", () => {
    expect(rowsInRegion(oceania, "Le taux le plus bas d'Océanie est celui de la Papouasie-Nouvelle-Guinée").kept.map((r) => r.key)).toEqual(["PNG", "AUS"]);
  });
  it("should read the region from the beat's eyebrow when the takeaway names none", () => {
    expect(rowsInRegion(oceania, "En 2024, 12 % en Papouasie-Nouvelle-Guinée, contre 100 % en Australie.", ["Cuisson · Océanie"]).outside.map((r) => r.key)).toEqual(["FRA", "HTI"]);
  });
  it("should keep every row under a French takeaway about the world", () => {
    expect(rowsInRegion(oceania, "Le taux le plus bas du monde", ["Cuisson · Océanie"]).outside).toEqual([]);
  });
  it("should read the Spanish name of Africa", () => {
    expect(rowsInRegion([...oceania, { key: "MLI", name: "Malí", value: 1 }], "el más bajo de África").kept.map((r) => r.key)).toEqual(["MLI"]);
  });
});

describe("regionScopeIn in French", () => {
  const { regionScopeIn } = require("../craft/_shared/regions.mjs");
  it("should not read the French participle « eu » as the European Union", () => {
    expect(regionScopeIn("La France a eu le taux le plus bas d'Afrique")?.name).toBe("Africa");
  });
});
