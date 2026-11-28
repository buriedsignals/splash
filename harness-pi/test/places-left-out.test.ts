import { describe, expect, it } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { assertPlacesLeftOutStated } from "../craft/_shared/guards.mjs";

// gx-proportional-symbol web (12B, 2026-11-14, i13): the plate said Algeria, Iraq, Morocco, Syria and Tunisia were
// left out, but beat.mjs filtered "Syrian Republic" where data.json writes "Syrian Arab Republic" — Syria was drawn,
// 42 of 46 countries, and nothing said so.

const KIT = join(
  import.meta.dirname,
  "..",
  "craft",
  "web",
  "proportional-symbol-symbol-bubble-map",
);
const places = [
  "France",
  "Germany",
  "Spain",
  "Algeria",
  "Syrian Arab Republic",
  "Morocco",
];

function beat() {
  const root = mkdtempSync(join(tmpdir(), "places-left-out-"));
  const here = join(root, "beats", "1");
  mkdirSync(here, { recursive: true });
  writeFileSync(
    join(root, "STORYBOARD.md"),
    '---\nsubject: "Les centrales"\n---\n',
  );
  // The run copies craft/_shared over the kit: the world file is the one a beat reads.
  copyFileSync(join(KIT, "..", "..", "_shared", "shapes.geojson"), join(here, "shapes.geojson"));
  writeFileSync(
    join(here, "data.json"),
    JSON.stringify({
      columns: [
        { name: "country", type: "text" },
        { name: "capacity_mw", type: "number" },
      ],
      rows: places.map((p, i) => [p, 1000 * (i + 1)]),
    }),
  );
  return here;
}

const drawn = (...names: string[]) => names.map((name) => ({ name, value: 1 }));
const SAID =
  "L'Algérie, la Syrie et le Maroc, hors du cadre, sont laissés de côté.";

describe("assertPlacesLeftOutStated", () => {
  it("should refuse a place the plate says is left out but the symbols draw", () => {
    expect(() =>
      assertPlacesLeftOutStated(
        drawn("France", "Germany", "Spain", "Syrian Arab Republic"),
        beat(),
        SAID,
      ),
    ).toThrow(/Syrian Arab Republic/);
  });

  it("should refuse a place of data.json the symbols leave out without a word on the plate", () => {
    expect(() =>
      assertPlacesLeftOutStated(
        drawn("France", "Germany", "Spain"),
        beat(),
        "Les centrales d'Europe.",
      ),
    ).toThrow(/Algeria/);
  });

  it("should pass places the symbols leave out when the plate names each one", () => {
    expect(() =>
      assertPlacesLeftOutStated(
        drawn("France", "Germany", "Spain"),
        beat(),
        SAID,
      ),
    ).not.toThrow();
  });

  it("should pass symbols that draw every place", () => {
    expect(() =>
      assertPlacesLeftOutStated(
        drawn(...places),
        beat(),
        "Les centrales d'Europe.",
      ),
    ).not.toThrow();
  });
});

describe("assertPlacesLeftOutStated's refusal", () => {
  const frBeat = () => {
    const here = beat();
    writeFileSync(join(here, "..", "..", "STORYBOARD.md"), '---\nsubject: "Les centrales"\nlanguage: fr\n---\n');
    return here;
  };
  const refusal = () => {
    try {
      assertPlacesLeftOutStated(drawn("France", "Germany", "Spain"), frBeat(), "Les centrales d'Europe.");
    } catch (e) {
      return (e as Error).message;
    }
    return "";
  };

  // On the world shapes file the frame is the drawn countries' (France, Germany, Spain): Algeria and Morocco touch it,
  // Syria lies outside it and is not asked for.
  it("should give the sentence to add to limits, in the story's language", () => {
    expect(refusal()).toMatch(/a value that works: add to limits "Hors carte : Algérie, Maroc\."/);
  });

  it("should pass once that sentence is on the plate", () => {
    const sentence = /add to limits "([^"]+)"/.exec(refusal())?.[1] ?? "";
    expect(() =>
      assertPlacesLeftOutStated(drawn("France", "Germany", "Spain"), frBeat(), `Les centrales d'Europe. ${sentence}`),
    ).not.toThrow();
  });
});

// sealed2-fr-europe-lowest (Qwen3.5-9B, 2026-11-25): a world table on the Europe map — the refusal asked the plate to
// name 196 places from Afghanistan to Zimbabwe, and "Africa (UN)". A place with no outline on the map is outside its
// frame, not left out by a filter.
describe("assertPlacesLeftOutStated — places outside the map's frame", () => {
  function world(extra: string[]) {
    const here = beat();
    writeFileSync(
      join(here, "data.json"),
      JSON.stringify({
        columns: [
          { name: "country", type: "text" },
          { name: "capacity_mw", type: "number" },
        ],
        rows: [...places, ...extra].map((p, i) => [p, 1000 * (i + 1)]),
      }),
    );
    return here;
  }
  const ALL = ["France", "Germany", "Spain", "Algeria", "Syrian Arab Republic", "Morocco"];

  it("should pass countries with no outline on the map that the plate does not name", () => {
    expect(() =>
      assertPlacesLeftOutStated(drawn(...ALL), world(["Afghanistan", "United States", "Africa (UN)", "World"]), "Les centrales d'Europe."),
    ).not.toThrow();
  });

  it("should still refuse a plant the symbols leave out unnamed, though no plant is a country outline", () => {
    const here = beat();
    const plants = ["Gravelines", "Flamanville", "Cattenom", "Paluel", "Blayais"];
    writeFileSync(
      join(here, "data.json"),
      JSON.stringify({
        columns: [
          { name: "plant", type: "text" },
          { name: "capacity_mw", type: "number" },
        ],
        rows: plants.map((p, i) => [p, 1000 * (i + 1)]),
      }),
    );
    expect(() => assertPlacesLeftOutStated(drawn("Gravelines", "Flamanville", "Cattenom", "Blayais"), here, "Les centrales de France.")).toThrow(/Paluel/);
  });

  it("should still refuse a country on the map that the symbols leave out unnamed", () => {
    expect(() =>
      assertPlacesLeftOutStated(drawn("France", "Germany", "Spain", "Syrian Arab Republic", "Morocco"), world(["Afghanistan", "World"]), "Les centrales d'Europe."),
    ).toThrow(/Algeria/);
  });

  it("should not ask the plate to name a place outside the map's frame", () => {
    expect(() =>
      assertPlacesLeftOutStated(drawn("France", "Germany", "Spain", "Syrian Arab Republic", "Morocco"), world(["Afghanistan", "World"]), "Les centrales d'Europe."),
    ).not.toThrow(/Afghanistan|World/);
  });
});
