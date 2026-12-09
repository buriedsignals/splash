// Rémy, 2026-12-09: every map kit takes the world and its provinces. The scrolly and video contour kits measured
// distance to the sea in a projection fixed on 52°N 10°E, over Europe's window, with every shape filled even-odd at
// once (a country kept as land under its provinces cancelled them out), and a raster byte that stopped at 765 km.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const root = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-contour-places-${process.pid}`);
afterAll(() => rmSync(root, { recursive: true, force: true }));

for (const format of ["scrolly", "video"]) {
  const dir = join(root, format);
  mkdirSync(dir, { recursive: true });
  cpSync(join(CRAFT, format, "contour-isoline"), dir, { recursive: true });
  cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
  const { centreOn, contourField } = await import(join(dir, "contour-field.mjs"));
  const { readPlaces } = await import(join(dir, "places.mjs"));
  const { cameraFor } = await import(join(dir, "geo-frame.mjs"));
  const measure = (study: string[]) => {
    const geo = readPlaces(dir, study);
    const b = cameraFor(geo.features, study);
    const window = { west: b[0][0], south: b[0][1], east: b[1][0], north: b[1][1] };
    centreOn((window.west + window.east) / 2, (window.south + window.north) / 2);
    return contourField(geo, { study: new Set(study), window, width: 1280, levels: [] });
  };

  describe(`the ${format} contour field outside Europe`, () => {
    it("should measure Canadian provinces as land, not as sea", () => {
      expect(measure(["CA-ON", "CA-QC", "CA-MB"]).median).toBeGreaterThan(150);
    });
    it("should find the deepest province of the three", () => {
      expect(measure(["CA-ON", "CA-QC", "CA-MB"]).deepestIso).toBe("CA-MB");
    });
    it("should hold a continent's interior in the raster's byte", () => {
      const f = measure(["USA", "CAN", "MEX"]);
      expect(f.raster.stepKm * 254).toBeGreaterThanOrEqual(f.deepest);
    });
  });
}

describe("the video contour subject outside Europe", async () => {
  const dir = join(root, "video");
  const { readingOf, subjectOf, lonLatOfFrame } = await import(join(dir, "subject.mjs"));
  const { mapSeatsOf, camerasOf } = await import(join(dir, "map-plan.mjs"));
  let subject: any = null;
  try {
    subject = subjectOf(readingOf({ study: ["CA-ON", "CA-QC", "CA-MB"] }, dir));
  } catch {
    // the tests below fail on a null subject
  }
  it("should put the farthest point back inside Canada, through the field's own centre", () => {
    const [lon, lat] = lonLatOfFrame(subject.field, subject.field.summit);
    expect(lon > -110 && lon < -60 && lat > 42 && lat < 62).toBe(true);
  });
  it("should probe the sea over the study's own window", () => {
    expect(Object.keys(mapSeatsOf(subject)).filter((k) => k.startsWith("sea-grid-")).length).toBe(25);
  });
  it("should frame the whole camera on Canada, not Europe", () => {
    // camX is Web Mercator's x in 0..1: below 0.4 is west of 36°W, Europe's camera sits near 0.53.
    expect(camerasOf({ width: 1920, height: 1080 }, null, subject.window).whole.camX).toBeLessThan(0.4);
  });
  it("should keep a European study on the worked example's window, with no grid", () => {
    const europe = subjectOf(readingOf({ study: ["DEU", "POL", "FRA"] }, dir));
    expect(Object.keys(mapSeatsOf(europe)).some((k) => k.startsWith("sea-grid-"))).toBe(false);
  });
});

describe("the web contour field outside Europe", () => {
  const dir = join(root, "web");
  mkdirSync(dir, { recursive: true });
  cpSync(join(CRAFT, "web", "contour-isoline"), dir, { recursive: true });
  cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
  // Measured inside each test: a kit that refuses the study fails the test, not the file's loading.
  let measured: any = null;
  const canadaOf = async () => (measured ??= (await import(join(dir, "field.mjs"))).measureSeaDistance(dir, { study: ["CA-ON", "CA-QC", "CA-MB"] }));
  it("should measure Canadian provinces as land, the deepest in Manitoba", async () => {
    expect((await canadaOf()).deepestIso).toBe("CA-MB");
  });
  it("should hand the plate the window it measured in", async () => {
    expect((await canadaOf()).bounds[0][0]).toBeLessThan(-90);
  });
  it("should put the grid's points back in Canada", async () => {
    const [lon, lat] = (await canadaOf())._grid.toLonLat([450, 450]);
    expect(lon > -110 && lon < -50 && lat > 35 && lat < 70).toBe(true);
  });
});
