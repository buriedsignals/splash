// A distance-to-sea field measured over subdivisions (CA-ON, US-NV) as well as countries: the gesture contour kits read
// their places from places.mjs, and the land is each shape's fill joined, not one even-odd fill of every edge (a
// country kept as land under its regions cancelled them out, and Nevada measured 0 km from the sea).
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const dir = mkdtempSync(join(tmpdir(), "geo-places-field-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
for (const f of readdirSync(join(CRAFT, "_shared")))
  cpSync(join(CRAFT, "_shared", f), join(dir, f), { recursive: true });
cpSync(
  join(CRAFT, "static", "contour-isoline.gestures", "field.mjs"),
  join(dir, "field.mjs"),
);
const { measureSeaDistance } = await import(join(dir, "field.mjs"));

describe("measureSeaDistance over places", () => {
  it("should measure Nevada and Utah hundreds of kilometres from the sea", () => {
    expect(
      measureSeaDistance(dir, { study: ["US-NV", "US-UT"] }).median,
    ).toBeGreaterThan(300);
  });

  it("should measure Canadian provinces with their deepest point in Manitoba", () => {
    expect(
      measureSeaDistance(dir, { study: ["CA-ON", "CA-QC", "CA-MB"] })
        .deepestIso,
    ).toBe("CA-MB");
  });

  it("should keep a European study set's median where it was measured", () => {
    expect(
      Math.round(measureSeaDistance(dir, { study: ["DEU", "POL"] }).median),
    ).toBe(256);
  });
});
