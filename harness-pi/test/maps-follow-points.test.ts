// The point-map kits held a camera wired to Europe (25° W–45° E, 34°–72° N) and refused, or framed empty sea for,
// any story elsewhere. Their camera now follows the story's own points (Rémy, 2026-11-28: maps follow the subject,
// not Europe), keeping the worked example's camera when the data is European.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const CRAFT = join(resolve(import.meta.dirname, ".."), "craft");
// As the driver materialises a kit: its files beside the shared ones, under a root that resolves `#shared/*`.
const BENCH = join(
  homedir(),
  ".splash-harness",
  "bench",
  "root",
  "stories",
  `zz-maps-follow-points-${process.pid}`,
);
afterAll(() => rmSync(BENCH, { recursive: true, force: true }));
async function kit(path: string, files: string[]) {
  const at = join(BENCH, path.replaceAll("/", "-"));
  mkdirSync(at, { recursive: true });
  for (const f of files) cpSync(join(CRAFT, path, f), join(at, f));
  cpSync(join(CRAFT, "_shared", "geo-frame.mjs"), join(at, "geo-frame.mjs"));
  return (f: string) => import(join(at, f));
}

const world = JSON.parse(
  readFileSync(join(CRAFT, "_shared", "shapes.geojson"), "utf8"),
).features;
const EUROPE_SITES = [
  [30.1, 47.5],
  [16.5, 49.1],
  [2.3, 48.9],
  [-8.6, 41.1],
  [24.9, 60.2],
];
// Piauí, Pernambuco, Rio Grande do Sul.
const BRAZIL_SITES = [
  [-42.8, -5.2],
  [-35.9, -9.7],
  [-51, -29],
];
const asPlaces = (pts: number[][]) => pts.map(([lon, lat]) => ({ lon, lat }));
type Box = { west: number; east: number; south: number; north: number };
const boxOf = (b: number[][]): Box => ({
  west: b[0][0],
  south: b[0][1],
  east: b[1][0],
  north: b[1][1],
});
const holdsAll = (b: Box, pts: number[][]) =>
  pts.every(
    ([lon, lat]) =>
      lon >= b.west && lon <= b.east && lat >= b.south && lat <= b.north,
  );

describe("every changed point-map kit", () => {
  const derives = [
    "scrolly/locator/render-beat.mjs",
    "scrolly/dot-density/render-beat.mjs",
    "scrolly/proportional-symbol-symbol-bubble-map/render-beat.mjs",
    "web/proportional-symbol-symbol-bubble-map/study-bounds.mjs",
    "web/dot-density/study-bounds.mjs",
    "video/locator/subject.mjs",
    "video/dot-density/map-plan.mjs",
    "video/proportional-symbol-symbol-bubble-map/map-plan.mjs",
  ];
  for (const file of derives)
    it(`should derive its camera from geo-frame in ${file}`, () => {
      const src = readFileSync(join(CRAFT, file), "utf8");
      expect([
        /^import \{[^}]*\bcameraOverPoints\b[^}]*\} from "\.\/geo-frame\.mjs";$/m.test(src),
        /cameraOverPoints\(/.test(src.replace(/^import.*$/gm, "")),
      ]).toEqual([true, true]);
    });

  const kits = [
    "scrolly/locator",
    "scrolly/dot-density",
    "scrolly/proportional-symbol-symbol-bubble-map",
    "web/proportional-symbol-symbol-bubble-map",
    "web/dot-density",
    "video/locator",
    "video/dot-density",
    "video/proportional-symbol-symbol-bubble-map",
  ];
  for (const k of kits)
    it(`should no longer refuse a story outside Europe in ${k}`, () => {
      const src = ["CONTRACT.md", "render-beat.mjs", "subject.mjs"]
        .map((f) => {
          try {
            return readFileSync(join(CRAFT, k, f), "utf8");
          } catch {
            return "";
          }
        })
        .join("\n");
      expect(
        src.match(
          /Europe only|draws Europe|outside Europe|locates a place in Europe|European country|WHOLE_WINDOW|SITE_WINDOW/g,
        ),
      ).toBeNull();
    });

  for (const k of [
    "web/proportional-symbol-symbol-bubble-map",
    "web/dot-density",
  ])
    it(`should bake the plate at the derived bounds in ${k}`, () => {
      const run = readFileSync(join(CRAFT, k, "render-beat.mjs"), "utf8");
      const bake = readFileSync(join(CRAFT, k, "bake.mjs"), "utf8");
      expect([
        run.includes('"--bounds", PLATE_BOUNDS'),
        /bounds: BEAT\.bounds/.test(bake),
        bake.includes('flag("--bounds"'),
      ]).toEqual([true, false, true]);
    });
});

describe("the web proportional symbol map's study bounds", async () => {
  const { studyBoundsOf, heightBound, EXAMPLE_BOUNDS } = await (
    await kit("web/proportional-symbol-symbol-bubble-map", ["study-bounds.mjs"])
  )("study-bounds.mjs");
  it("should keep the worked example's bounds for European stations, Armenia included", () => {
    expect(studyBoundsOf(asPlaces([...EUROPE_SITES, [44.5, 40.2]]))).toBe(
      EXAMPLE_BOUNDS,
    );
  });
  it("should hold every Brazilian station", () => {
    expect(
      holdsAll(boxOf(studyBoundsOf(asPlaces(BRAZIL_SITES))), BRAZIL_SITES),
    ).toBe(true);
  });
  it("should keep the review camera bound by its height for Brazil", () => {
    expect(heightBound(studyBoundsOf(asPlaces(BRAZIL_SITES)))).toBe(true);
  });
});

describe("the web dot density map's study bounds", async () => {
  const { studyBoundsOf, EXAMPLE_BOUNDS } = await (
    await kit("web/dot-density", ["study-bounds.mjs"])
  )("study-bounds.mjs");
  it("should keep the worked example's bounds for European places", () => {
    expect(studyBoundsOf(asPlaces(EUROPE_SITES))).toBe(EXAMPLE_BOUNDS);
  });
  it("should hold every Brazilian place and not reach Europe", () => {
    const b = boxOf(studyBoundsOf(asPlaces(BRAZIL_SITES)));
    expect([holdsAll(b, BRAZIL_SITES), b.east < 0]).toEqual([true, true]);
  });
});

describe("the video locator's whole window", async () => {
  const load = await kit("video/locator", ["subject.mjs", "map-plan.mjs"]);
  const { wholeWindowOf, EUROPE_WINDOW, CLOSE_LON, CLOSE_LAT } =
    await load("subject.mjs");
  const { mapSeatsOf } = await load("map-plan.mjs");
  const close = (lon: number, lat: number) => ({
    west: lon - CLOSE_LON,
    east: lon + CLOSE_LON,
    south: lat - CLOSE_LAT,
    north: lat + CLOSE_LAT,
  });
  const subject = (lon: number, lat: number, iso: string) => ({
    biggest: { lon, lat },
    closeWindow: close(lon, lat),
    wholeWindow: wholeWindowOf(world, [lon, lat], iso, close(lon, lat)),
  });
  it("should open on the worked example's Europe for Zaporizhzhia", () => {
    expect(wholeWindowOf(world, [35.1, 47.5], "UKR", close(35.1, 47.5))).toBe(
      EUROPE_WINDOW,
    );
  });
  it("should open on Brazil, close-up included, for a site in Piauí", () => {
    const w = wholeWindowOf(world, [-42.8, -5.2], "BRA", close(-42.8, -5.2));
    expect([
      holdsAll(w, [
        [-73.9, -33.7],
        [-34.8, 5.2],
        [-51.8, 0.0],
        [-33.8, -0.4],
      ]),
      w.east < 0,
    ]).toEqual([true, true]);
  });
  it("should keep the example's measured seats for a European subject", () => {
    expect(
      Object.keys(mapSeatsOf(subject(35.1, 47.5, "UKR"))).some((k) =>
        k.startsWith("sea-grid"),
      ),
    ).toBe(false);
  });
  it("should seat a grid of sea probes over the close-up for a subject outside Europe", () => {
    expect(
      Object.keys(mapSeatsOf(subject(-42.8, -5.2, "BRA"))).filter((k) =>
        k.startsWith("sea-grid"),
      ).length,
    ).toBe(25);
  });
});

for (const k of [
  "video/dot-density",
  "video/proportional-symbol-symbol-bubble-map",
])
  describe(`the ${k} video's whole-map bounds`, async () => {
    const { boundsOf, mapSeatsOf } = await (
      await kit(k, ["map-plan.mjs"])
    )("map-plan.mjs");
    const stations = (pts: number[][]) => ({
      stations: pts.map(([lon, lat]) => ({ lon, lat, mw: 1 })),
    });
    it("should keep the worked example's frame for European sites", () => {
      expect(boundsOf(stations(EUROPE_SITES))).toEqual({
        west: -25,
        east: 42,
        south: 41.1,
        north: 60.2,
        example: true,
      });
    });
    it("should frame the Brazilian sites, not Europe's longitudes", () => {
      const b = boundsOf(stations(BRAZIL_SITES));
      expect([holdsAll(b, BRAZIL_SITES), b.east < 0]).toEqual([true, true]);
    });
    it("should refuse sites spanning more than half the globe", () => {
      expect(() =>
        boundsOf(
          stations([
            [-120, 40],
            [120, 40],
            [130, 35],
          ]),
        ),
      ).toThrow(/half the globe/);
    });
    it("should keep the example's measured seats for European sites", () => {
      expect(
        Object.keys(mapSeatsOf(stations(EUROPE_SITES))).some((s) =>
          s.startsWith("sea-grid"),
        ),
      ).toBe(false);
    });
    it("should seat a grid of sea probes for sites outside Europe", () => {
      expect(
        Object.keys(mapSeatsOf(stations(BRAZIL_SITES))).filter((s) =>
          s.startsWith("sea-grid"),
        ).length,
      ).toBe(25);
    });
  });
