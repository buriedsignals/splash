import { describe, expect, it } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { assertSymbolUnitStated } from "../craft/_shared/guards.mjs";

// gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13, 1794596634993): the symbols summed data.json's 8 900 plants into
// one circle per country, but limits and alt said "Un cercle par centrale" — copied from the storyboard's limits.

const KIT = join(import.meta.dirname, "..", "craft", "web", "proportional-symbol-symbol-bubble-map");
const countries = ["France", "Germany", "Spain", "Italy"];

function beat() {
  const root = mkdtempSync(join(tmpdir(), "symbol-unit-"));
  const here = join(root, "beats", "1");
  mkdirSync(here, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), '---\nsubject: "Les centrales"\nlanguage: fr\n---\n');
  // The run copies craft/_shared over the kit: the world file is the one a beat reads.
  copyFileSync(join(KIT, "..", "..", "_shared", "shapes.geojson"), join(here, "shapes.geojson"));
  const rows = countries.flatMap((c) => [1, 2, 3].map((n) => [c, `${c} plant ${n}`, 100 * n]));
  writeFileSync(
    join(here, "data.json"),
    JSON.stringify({
      columns: [
        { name: "country", type: "text" },
        { name: "plant", type: "text" },
        { name: "capacity_mw", type: "number" },
      ],
      rows,
    }),
  );
  return here;
}

const perCountry = () => countries.map((name) => ({ name, value: 600 }));
const perPlant = () => countries.flatMap((c) => [1, 2, 3].map((n) => ({ name: `${c} plant ${n}`, value: 100 * n })));

describe("assertSymbolUnitStated", () => {
  it("should refuse a plate that says one circle per plant when the symbols draw one per country", () => {
    expect(() => assertSymbolUnitStated(perCountry(), beat(), "Un cercle par centrale, sa surface est sa puissance.")).toThrow(
      /a value that works: "un cercle par pays"/,
    );
  });

  it("should pass a plate that says one circle per country when the symbols draw one per country", () => {
    expect(() => assertSymbolUnitStated(perCountry(), beat(), "Un cercle par pays, sa surface est sa puissance.")).not.toThrow();
  });

  it("should pass a plate that says one circle per plant when the symbols draw one per plant", () => {
    expect(() => assertSymbolUnitStated(perPlant(), beat(), "Un cercle par centrale, à ses coordonnées.")).not.toThrow();
  });

  // sealed2-fr-europe-lowest seat check (2026-11-25): a panel of every country and year, the beat drawing 2023 only —
  // one row per circle. The guard counted 19 166 rows for 62 circles, called it a sum, and read "European" for the noun.
  function panel(column = "entity") {
    const here = beat();
    writeFileSync(
      join(here, "data.json"),
      JSON.stringify({
        columns: [
          { name: column, type: "text" },
          { name: "year", type: "number" },
          { name: "rate", type: "number" },
        ],
        rows: countries.flatMap((c, i) => [2021, 2022, 2023].map((y) => [c, y, 1 + i / 10 + (y - 2021) / 100])),
      }),
    );
    return here;
  }
  const in2023 = () => countries.map((name, i) => ({ name, value: 1 + i / 10 + 0.02 }));

  it("should pass one circle per row of a panel the beat filtered to one year, whatever the plate calls it", () => {
    expect(() => assertSymbolUnitStated(in2023(), panel(), "Un cercle par centrale.")).not.toThrow();
  });

  it("should still refuse a sum over a panel's years said as one circle per plant", () => {
    const summed = countries.map((name, i) => ({ name, value: 3 * (1 + i / 10) + 0.03 }));
    expect(() => assertSymbolUnitStated(summed, panel("country"), "Un cercle par centrale.")).toThrow(/un cercle par pays/);
  });

  it("should take circles on country outlines for countries, whatever the column is called", () => {
    const summed = countries.map((name, i) => ({ name, value: 3 * (1 + i / 10) + 0.03 }));
    expect(() => assertSymbolUnitStated(summed, panel("entity"), "Un cercle par centrale.")).toThrow(/un cercle par pays/);
  });

  it("should read the noun past an adjective: one circle per European country", () => {
    const summed = countries.map((name, i) => ({ name, value: 3 * (1 + i / 10) + 0.03 }));
    expect(() => assertSymbolUnitStated(summed, panel("country"), "Un cercle par grand pays.")).not.toThrow();
  });
});
