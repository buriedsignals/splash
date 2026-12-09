// Rémy, 2026-12-09: every map kit takes the world. The video tile cartogram and hex grid placed only the countries of
// their designed Europe grids and held Europe's camera, reading the sea off a North Atlantic seat.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const root = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-tile-hex-video-${process.pid}`);
const stage = (kit: string) => {
  const dir = join(root, kit);
  mkdirSync(dir, { recursive: true });
  cpSync(join(CRAFT, "video", kit), dir, { recursive: true });
  cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
  return dir;
};
const tile = stage("cartogram-area-distortion-and-tile-cartogram");
const hex = stage("hex-grid-spatial-binning-and-hex-cartogram");
afterAll(() => rmSync(root, { recursive: true, force: true }));

const africa = ["NGA", "GHA", "CIV", "SEN", "MLI", "NER", "TCD", "CMR", "KEN", "ETH", "ZAF", "AGO"];
const tileBeat = { rows: africa.map((iso, i) => ({ iso, name: iso, value: 10 + i * 6 })), breaks: [30, 60] };
const hexBeat = { rows: africa.map((iso, i) => ({ iso, name: iso, count: 1000 * (i + 1), rate: 12 - i })), countBreaks: [3000, 6000], rateBreaks: [4, 8], origin: "SDN" };

describe("the video tile cartogram outside Europe", () => {
  it("should place every African country on a tile", async () => {
    const { readingOf, GRID } = await import(join(tile, "subject.mjs"));
    expect(readingOf(tileBeat, tile, GRID).reading.placed.length).toBe(africa.length);
  });
  it("should hold the study's own window", async () => {
    const s = await import(join(tile, "subject.mjs"));
    s.readingOf(tileBeat, tile, s.GRID);
    expect(s.WINDOW[1]).toBeLessThan(-20);
  });
  it("should read the sea off a seat inside that window", async () => {
    const s = await import(join(tile, "subject.mjs"));
    s.readingOf(tileBeat, tile, s.GRID);
    const { mapSeatsOf } = await import(join(tile, "map-plan.mjs"));
    const [x, y] = mapSeatsOf().sea;
    expect(x > s.WINDOW[0] && x < s.WINDOW[2] && y > s.WINDOW[1] && y < s.WINDOW[3]).toBe(true);
  });
});

describe("the video hex grid outside Europe", () => {
  it("should place every host and the origin on a cell", async () => {
    const { readingOf, subjectOf } = await import(join(hex, "subject.mjs"));
    expect(subjectOf(readingOf(hexBeat).reading, hexBeat).cells.length).toBe(africa.length + 1);
  });
  it("should hold the study's own window", async () => {
    const s = await import(join(hex, "subject.mjs"));
    s.readingOf(hexBeat);
    expect(s.WINDOW[1]).toBeLessThan(-20);
  });
});
