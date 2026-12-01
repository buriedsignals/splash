// The contour kits measured distance to the sea inside one fixed Europe window: a study set anywhere else was
// refused as "wholly outside the measuring frame (Europe, …)" (Rémy, 2026-11-28: the maps must follow the subject).
import { describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const SHARED = join(CRAFT, "_shared");
// At render time the driver copies craft/_shared beside the kit, so field.mjs imports ./geo-frame.mjs from its own folder.
const AT = mkdtempSync(join(tmpdir(), "contour-field-"));
cpSync(join(CRAFT, "static", "contour-isoline.gestures", "field.mjs"), join(AT, "field.mjs"));
cpSync(join(SHARED, "geo-frame.mjs"), join(AT, "geo-frame.mjs"));
const { measureSeaDistance, WINDOW } = await import(join(AT, "field.mjs"));

describe("a contour field outside Europe", () => {
  let measured: any;
  const sahel = () => (measured ??= measureSeaDistance(SHARED, { study: ["TCD", "NER", "MLI", "SDN", "CAF", "NGA"] }));
  it("should measure the field over the study set's own window", () => {
    expect(sahel().window.south).toBeLessThan(WINDOW.south);
  }, 60_000);
  it("should find the farthest point from the sea in central Africa", () => {
    expect([sahel().deepestIso, Math.round(sahel().deepest / 100)]).toEqual(["CAF", 18]);
  }, 60_000);
  it("should bake the plate at the field's own window", () => {
    expect(sahel().plateBounds).toEqual(sahel().bounds);
  }, 60_000);
  it("should keep every study cell farther from the paper's edge than from its sea", () => {
    const { grid, studyLand, frame } = sahel()._grid;
    const { W, H, cellKm } = frame;
    let worst = Infinity;
    for (let i = 0; i < W * H; i++)
      if (studyLand[i]) {
        const edge = (Math.min(i % W, W - 1 - (i % W), Math.floor(i / W), H - 1 - Math.floor(i / W)) + 0.5) * cellKm;
        worst = Math.min(worst, edge - grid[i]);
      }
    expect(worst).toBeGreaterThanOrEqual(0);
  }, 60_000);
});

describe("the worked example's Europe field", () => {
  const study = ["FRA", "DEU", "POL", "ESP", "ITA", "UKR", "BLR", "HUN", "AUT", "CZE"];
  let measured: any;
  const europe = () => (measured ??= measureSeaDistance(SHARED, { study }));
  it("should measure in the proof's window", () => {
    expect(europe().window).toBe(WINDOW);
  }, 60_000);
  it("should give the figures it gave before the window followed the study set", () => {
    expect([Math.round(europe().median), Math.round(europe().deepest), europe().deepestIso]).toEqual([202, 682, "BLR"]);
  }, 60_000);
});

describe("the contour kits' carried machinery", () => {
  it("should hold one field.mjs in all four formats", () => {
    const read = (f: string) => readFileSync(join(CRAFT, f, "contour-isoline.gestures", "field.mjs"), "utf8");
    expect(new Set(["static", "web", "video", "scrolly"].map(read)).size).toBe(1);
  }, 60_000);
});
