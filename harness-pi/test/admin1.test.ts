import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { regionCodesOf, withRegions } from "../craft/_shared/admin1.mjs";
// @ts-expect-error untyped kit module
import { iso3Of } from "../craft/_shared/countries.mjs";
// @ts-expect-error untyped kit module
import { readShapes } from "../craft/_shared/gesture-geo-area-run.mjs";
// @ts-expect-error untyped kit module
import { layoutCells } from "../craft/_shared/gesture-geo-area-shapes.mjs";

// A table of one country's regions had no shape on any local map: the world file holds countries only (2026-11-28).
// These are the stress stories' own names, as the journalist wrote them.
const kit = join(import.meta.dirname, "..", "craft", "_shared");
const namesOf = (story: string) =>
  readFileSync(
    join(
      import.meta.dirname,
      "..",
      "..",
      "stories",
      story,
      "source",
      "data.csv",
    ),
    "utf8",
  )
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => l.split(",")[0]);

describe("regionCodesOf", () => {
  it("should resolve every Swiss canton, an emoji in a name included", () => {
    expect(
      new Set(regionCodesOf(namesOf("stress-n-chomage-cantons"), kit).codes)
        .size,
    ).toBe(26);
  });

  it("should resolve Polish voivodeships written without their administrative word", () => {
    expect(
      regionCodesOf(namesOf("stress-ad-polish-hospital-beds"), kit).codes.slice(
        0,
        2,
      ),
    ).toEqual(["PL-MZ", "PL-SL"]);
  });

  it("should resolve Greek regions written in the nominative", () => {
    expect(
      new Set(regionCodesOf(namesOf("stress-r-greek-schools"), kit).codes).size,
    ).toBe(13);
  });

  it("should resolve Tunisian governorates written in Arabic", () => {
    expect(
      regionCodesOf(namesOf("stress-x-tunisian-water"), kit).codes.slice(0, 2),
    ).toEqual(["TN-11", "TN-61"]);
  });

  it("should leave a list of countries to the country map", () => {
    expect(regionCodesOf(["France", "Germany", "Spain"], kit)).toBeNull();
  });

  it("should give the closest region for a misspelt one", () => {
    expect(regionCodesOf(["Zürich", "Genfe", "Vaud"], kit).closest).toEqual({
      Genfe: "Genève",
    });
  });
});

describe("iso3Of on regions", () => {
  it("should return region codes for a table of one country's regions", () => {
    expect([...iso3Of(["Mazowieckie", "Śląskie", "Pomorskie"], kit)]).toEqual([
      "PL-MZ",
      "PL-SL",
      "PL-PM",
    ]);
  });

  it("should still return country codes for countries", () => {
    expect([...iso3Of(["France", "Germany"], kit)]).toEqual(["FRA", "DEU"]);
  });

  it("should refuse a misspelt region with the rename that works", () => {
    expect(() => iso3Of(["Zürich", "Genfe", "Vaud"], kit)).toThrow(
      /"Genfe": "Genève"/,
    );
  });
});

describe("withRegions", () => {
  const shapes = readShapes(kit);

  it("should swap the country's outline for its regions when rows are keyed by region codes", () => {
    const iso = withRegions(shapes, ["CH-ZH", "CH-GE"], kit).features.map(
      (f: any) => f.properties.iso,
    );
    expect([
      iso.includes("CHE"),
      iso.filter((k: string) => k.startsWith("CH-")).length,
    ]).toEqual([false, 26]);
  });

  it("should leave the shapes unchanged for country keys", () => {
    expect(withRegions(shapes, ["FRA", "DEU"], kit)).toBe(shapes);
  });
});

describe("a regional choropleth", () => {
  it("should draw one cell per canton", () => {
    const rows = ["CH-ZH", "CH-GE", "CH-VD", "CH-BE"].map((key, i) => ({
      key,
      name: key,
      value: i + 1,
    }));
    const layout = layoutCells("choropleth", {
      rows,
      shapes: readShapes(
        kit,
        rows.map((r) => r.key),
      ),
      points: [],
      box: { x: 0, y: 0, width: 1000, height: 700 },
    });
    expect(
      layout.cells.map((c: any) => c.key)
        .sort(),
    ).toEqual(["CH-BE", "CH-GE", "CH-VD", "CH-ZH"]);
  });
});

// stress-n web (2026-11-28): the frame's 3° floor of margin was wider than Switzerland; the 26 cantons were a speck in
// a map of Europe.
describe("a regional choropleth's frame", () => {
  it("should let the regions fill the frame", () => {
    const rows = regionCodesOf(namesOf("stress-n-chomage-cantons"), kit).codes.map((key: string, i: number) => ({ key, name: key, value: i }));
    const box = { x: 0, y: 0, width: 900, height: 600 };
    const layout = layoutCells("choropleth", { rows, shapes: readShapes(kit, rows.map((r: any) => r.key)), points: [], box });
    const xs = layout.cells
      .filter((c: any) => String(c.key).startsWith("CH-"))
      .flatMap((c: any) => [...String(c.d).matchAll(/(-?\d+(?:\.\d+)?)\s+-?\d+(?:\.\d+)?/g)].map((m) => Number(m[1])));
    expect((Math.max(...xs) - Math.min(...xs)) / box.width).toBeGreaterThan(0.6);
  });
});
