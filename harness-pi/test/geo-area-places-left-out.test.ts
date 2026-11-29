import { describe, expect, it } from "bun:test";
import {
  assertAltsDrawn,
  placesLeftOut,
  wholeEuropeClaim,
} from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed2-fr-europe-lowest (Gemma 12B, Osaurus, 2026-11-24): the beat typed its own list of 37 codes for "the lowest
// fertility rate in Europe" and left out Spain, the United Kingdom, Switzerland and Croatia. The map drew them as
// blank land and nothing said so.
const table = {
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "number" },
    { name: "fertility_rate", type: "number" },
  ],
  rows: [
    ["Ukraine", "UKR", 2022, 1.2],
    ["Ukraine", "UKR", 2023, 0.977],
    ["Malta", "MLT", 2023, 1.098],
    ["Spain", "ESP", 2022, 1.16],
    ["Spain", "ESP", 2023, 1.12],
    ["Moldova", "MDA", 2023, 0.9],
    ["Yemen", "YEM", 2023, 3.6],
  ],
};
const rows = [
  { key: "UKR", name: "Ukraine", value: 0.977 },
  { key: "MLT", name: "Malta", value: 1.098 },
];
const drawable = new Set(["UKR", "MLT", "ESP", "MDA", "VAT"]);

describe("placesLeftOut", () => {
  it("should name a place the map draws and data.json reports that rows leave out, at the rows' year", () => {
    expect(placesLeftOut(rows, drawable, table)).toContainEqual({
      key: "ESP",
      name: "Spain",
      value: 1.12,
      year: 2023,
    });
  });

  it("should not name a place data.json does not report", () => {
    expect(
      placesLeftOut(rows, drawable, table).map((p) => p.key),
    ).not.toContain("VAT");
  });

  it("should not name a place the map does not draw", () => {
    expect(
      placesLeftOut(rows, drawable, table).map((p) => p.key),
    ).not.toContain("YEM");
  });
});

describe("wholeEuropeClaim", () => {
  it("should read a takeaway about Europe as about every place the map draws", () => {
    expect(
      wholeEuropeClaim("no European country was above Montenegro's 1.80"),
    ).toBe(true);
  });

  it("should read a takeaway about the EU as about a subset", () => {
    expect(wholeEuropeClaim("the lowest rate in the European Union")).toBe(
      false,
    );
  });

  it("should read a French takeaway about the UE as about a subset", () => {
    expect(wholeEuropeClaim("le taux le plus bas de l'UE en Europe")).toBe(
      false,
    );
  });
});

describe("assertEuropeDrawn", () => {
  const {
    assertEuropeDrawn,
  } = require("../craft/_shared/gesture-geo-area-run.mjs");
  it("should refuse rows that leave out a reported place under a takeaway about Europe, naming it and its code", () => {
    expect(() =>
      assertEuropeDrawn(
        rows,
        drawable,
        table,
        "Ukraine had the lowest rate in Europe",
      ),
    ).toThrow(/Spain.*2023.*"ESP"/);
  });
  it("should only note a left-out place under a takeaway about the EU", () => {
    expect(
      assertEuropeDrawn(rows, drawable, table, "Ukraine is outside the EU"),
    ).toMatch(/Spain/);
  });
  it("should only note a left-out neighbour the window draws that is no European state", () => {
    const table2 = {
      ...table,
      rows: [...table.rows, ["Algeria", "DZA", 2023, 2.7]],
    };
    const all = [
      ...rows,
      { key: "ESP", name: "Spain", value: 1.12 },
      { key: "MDA", name: "Moldova", value: 0.9 },
    ];
    expect(
      assertEuropeDrawn(
        all,
        new Set([...drawable, "DZA"]),
        table2,
        "lowest in Europe",
      ),
    ).toMatch(/NOTE.*Algeria/);
  });
  // sealed5-cc-latam-map (12B, Osaurus, 2026-11-29): the beat typed its own region list and left out Chile, Bolivia,
  // Uruguay…; the map drew them grey under "the lowest share in Latin America and the Caribbean".
  const latam = {
    ...table,
    rows: [
      ["Haiti", "HTI", 2024, 6],
      ["Chile", "CHL", 2024, 96],
      ["Mexico", "MEX", 2024, 88],
      ["Guadeloupe", "GLP", 2024, 90],
      ["United States", "USA", 2024, 100],
    ],
  };
  const latamRows = [
    { key: "HTI", name: "Haiti", value: 6 },
    { key: "MEX", name: "Mexico", value: 88 },
  ];
  const latamDrawable = new Set(["HTI", "CHL", "MEX", "GLP", "USA"]);
  it("should refuse rows that leave out a reported country under a takeaway about Latin America, naming its code", () => {
    expect(() =>
      assertEuropeDrawn(
        latamRows,
        latamDrawable,
        latam,
        "Haiti had the lowest share in Latin America and the Caribbean",
      ),
    ).toThrow(/Chile.*"CHL"/);
  });
  it("should only note a left-out neighbour outside the region the takeaway names", () => {
    const all = [
      ...latamRows,
      { key: "CHL", name: "Chile", value: 96 },
      { key: "GLP", name: "Guadeloupe", value: 90 },
    ];
    expect(
      assertEuropeDrawn(
        all,
        latamDrawable,
        latam,
        "Haiti had the lowest share in Latin America",
      ),
    ).toMatch(/NOTE.*United States/);
  });
  it("should only note a left-out territory under a takeaway about the region's countries", () => {
    const all = [
      ...latamRows,
      { key: "CHL", name: "Chile", value: 96 },
      { key: "USA", name: "United States", value: 100 },
    ];
    expect(
      assertEuropeDrawn(
        all,
        latamDrawable,
        latam,
        "Haiti was the Latin American country with the lowest share",
      ),
    ).toMatch(/NOTE.*Guadeloupe/);
  });
  it("should say nothing when rows hold every reported place", () => {
    const all = [
      ...rows,
      { key: "ESP", name: "Spain", value: 1.12 },
      { key: "MDA", name: "Moldova", value: 0.9 },
    ];
    expect(assertEuropeDrawn(all, drawable, table, "lowest in Europe")).toBe(
      "",
    );
  });
});

// sealed2-fr-europe-lowest run 11 (Qwen3.5-9B, Osaurus, 2026-11-25): the alt counted 236 countries over 63 drawn places.
describe("assertAltsDrawn", () => {
  it("should give the count of places drawn as the value that works for an alt that counts more", () => {
    const values = [
      0.98,
      1.1,
      ...Array.from({ length: 61 }, (_, i) => 1.2 + i / 100),
    ];
    expect(() =>
      assertAltsDrawn(
        "Map of Europe, 236 countries. Ukraine is lowest at 0.98.",
        [...values, 63, 63, 1.5],
        "places",
        values,
      ),
    ).toThrow(/a value that works: 63\b/);
  });
});
