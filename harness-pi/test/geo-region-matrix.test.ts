// Every geo family frames and seats each region, computed without a render (plan U18). The cameras and grids were
// measured on Europe first; a story elsewhere fell back to the Europe window (U13), a Europe grid (U17) or the world.
import { describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { frameDefects } from "../eval/visual-checks.ts";
import { cameraFor, cameraOnCountries, cameraOverPoints, EUROPE_WINDOW, mainParts } from "../craft/_shared/geo-frame.mjs";
import { fitCamera, mercator } from "../craft/_shared/gesture-family-geo.mjs";
import { extentOf, layoutCells } from "../craft/_shared/gesture-geo-area-shapes.mjs";
import { drawnArea, MIN_DRAWN_AREA, smallSubjects } from "../craft/_shared/small-subject.mjs";
import { REGION_MEMBERS } from "../craft/_shared/regions.mjs";
import { WORLD_ISO3 } from "../craft/_shared/world-codes.mjs";

const SHARED = join(import.meta.dir, "..", "craft", "_shared");
const world = JSON.parse(readFileSync(join(SHARED, "shapes.geojson"), "utf8"));
const admin1 = JSON.parse(readFileSync(join(SHARED, "admin1.geojson"), "utf8"));
export const REGIONS: Record<string, string[]> = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "regions", "regions.json"), "utf8"));

type Feature = { properties: { iso: string } };
type Box = { west: number; east: number; south: number; north: number };
type Camera = number[][];
const featuresOf = (codes: string[]): Feature[] =>
  [...world.features, ...admin1.features].filter((f: Feature) => codes.includes(f.properties.iso));
const shapesOf = (codes: string[]) => ({ type: "FeatureCollection", features: featuresOf(codes) });
const centreOf = (f: Feature): [number, number] => {
  const b = mainParts(f).sort((p: Box, q: Box) => (q.east - q.west) * (q.north - q.south) - (p.east - p.west) * (p.north - p.south))[0];
  return [(b.west + b.east) / 2, (b.south + b.north) / 2];
};
const holdsPoint = ([[w, s], [e, n]]: Camera, [lon, lat]: number[]) => lon >= w && lon <= e && lat >= s && lat <= n;
const holdsPart = (cam: Camera, f: Feature) =>
  mainParts(f).some((b: Box) => holdsPoint(cam, [b.west, b.south]) && holdsPoint(cam, [b.east, b.north]));
const isEurope = (cam: Camera) => cam === EUROPE_WINDOW;
const BOX = { x: 0, y: 0, width: 900, height: 600 };

// What each family's own camera (or layout) leaves out of the region; empty is the pass.
const FAMILIES: Record<string, (codes: string[]) => string[]> = {
  // Measured on the drawing, not the window: the Europe frame has margin past the window's 68° N (Sweden is whole).
  choropleth(codes) {
    const cells = layoutCells("choropleth", { rows: codes.map((key, i) => ({ key, name: key, value: i })), shapes: shapesOf(codes), box: BOX }).cells;
    const small = smallSubjects(cells, codes);
    return codes.filter((c) => {
      const cell = cells.find((x: { key: string }) => x.key === c);
      return !cell?.d || insideShare(cell.d) < 0.5 || (drawnArea(cell.d) < MIN_DRAWN_AREA && !small.includes(c));
    });
  },
  hex: (codes) => seatedOutside("hex-grid-spatial-binning-and-hex-cartogram", codes),
  cartogram: (codes) => seatedOutside("cartogram-area-distortion-and-tile-cartogram", codes),
  locator(codes) {
    const f = featuresOf([codes[0]])[0];
    const cam = cameraOverPoints(featuresOf(codes), [centreOf(f)], [codes[0]], EUROPE_WINDOW);
    return holdsPart(cam, f) ? [] : [codes[0]];
  },
  symbol: (codes) => pointsOutside(codes),
  "dot density": (codes) => pointsOutside(codes),
  flow(codes) {
    const cam = cameraOnCountries(featuresOf(codes), codes, EUROPE_WINDOW);
    return codes.filter((c) => !holdsPart(cam, featuresOf([c])[0]));
  },
  // The gesture path's camera for a point family (contour fields, every point kit's web/video whole view).
  contour(codes) {
    const pts = featuresOf(codes).map(centreOf);
    const { camX, camY, camZoom } = fitCamera(pts, { width: BOX.width, height: BOX.height });
    const scale = 512 * 2 ** camZoom;
    return featuresOf(codes)
      .filter((f) => {
        const [x, y] = mercator(...centreOf(f));
        const [px, py] = [(x - camX) * scale + BOX.width / 2, (y - camY) * scale + BOX.height / 2];
        return px < 0 || px > BOX.width || py < 0 || py > BOX.height;
      })
      .map((f) => f.properties.iso);
  },
};

function insideShare(d: string) {
  const xy = [...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  return xy.filter(([x, y]) => x >= BOX.x && x <= BOX.x + BOX.width && y >= BOX.y && y <= BOX.y + BOX.height).length / (xy.length || 1);
}

function seatedOutside(variant: string, codes: string[]) {
  const { cells } = layoutCells(variant, { rows: codes.map((key, i) => ({ key, name: key, value: i })), shapes: shapesOf(codes), box: BOX });
  return codes.filter((c) => {
    const s = cells.find((x: { key: string }) => x.key === c)?.seat;
    return !s || s.x < BOX.x || s.x > BOX.x + BOX.width || s.y < BOX.y || s.y > BOX.y + BOX.height;
  });
}

function pointsOutside(codes: string[]) {
  const pts = featuresOf(codes).map(centreOf);
  const cam = cameraOverPoints([], pts, [], EUROPE_WINDOW);
  return featuresOf(codes).filter((f, i) => !holdsPoint(cam, pts[i])).map((f) => f.properties.iso);
}

// The camera a non-European region must not keep, per family that has one.
const CAMERAS: Record<string, (codes: string[]) => Camera> = {
  choropleth: (codes) => cameraFor(featuresOf(codes), codes),
  flow: (codes) => cameraOnCountries(featuresOf(codes), codes, EUROPE_WINDOW),
  symbol: (codes) => cameraOverPoints([], featuresOf(codes).map(centreOf), [], EUROPE_WINDOW),
  locator: (codes) => cameraOverPoints(featuresOf(codes), [centreOf(featuresOf([codes[0]])[0])], [codes[0]], EUROPE_WINDOW),
};

describe("the continents a takeaway can name", () => {
  // UN M49 lists neither Kosovo nor Taiwan; a story about Asia drew Taiwan as "outside Asia" (U18 still).
  it("should hold every country of the world map but Antarctica", () => {
    const held = new Set(["Africa", "Americas", "Asia", "Europe", "Oceania"].flatMap((c) => REGION_MEMBERS[c]));
    expect([...WORLD_ISO3].filter((c) => c !== "ATA" && !held.has(c))).toEqual([]);
  });
});

describe("a shape's reach from its seat", () => {
  it("should be measured side by side", () => {
    expect(extentOf({ seat: { x: 10, y: 20 }, d: "M0 0L40 0L40 30L0 30Z" })).toEqual({ left: 10, right: 30, up: 20, down: 10 });
  });
});

describe("the region fixtures", () => {
  it("should name a shape for every code of every region", () => {
    expect(Object.entries(REGIONS).flatMap(([r, codes]) => codes.filter((c) => !featuresOf([c]).length).map((c) => `${r}:${c}`))).toEqual([]);
  });
});

for (const [family, outside] of Object.entries(FAMILIES))
  describe(`the ${family} family`, () => {
    for (const [region, codes] of Object.entries(REGIONS))
      it(`should frame every place of ${region}`, () => {
        expect(outside(codes)).toEqual([]);
      });
  });

for (const [family, camera] of Object.entries(CAMERAS))
  describe(`the ${family} camera`, () => {
    for (const [region, codes] of Object.entries(REGIONS).filter(([r]) => r !== "Europe"))
      it(`should leave the Europe window for ${region}`, () => {
        expect(isEurope(camera(codes))).toBe(false);
      });
    it("should not open to the whole world for any region", () => {
      expect(Object.entries(REGIONS).filter(([, codes]) => { const [[w], [e]] = camera(codes); return e - w > 180; }).map(([r]) => r)).toEqual([]);
    });
  });

// ── the heavy lane: one still per region, through the static choropleth, held to U2's frame checks ──────────────────
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const ASIA = join(import.meta.dir, "fixtures", "geo-small-subject-asia");
const KIT = join(SHARED, "..", "static", "choropleth.gestures");

function regionFill(codes: string[]) {
  const layer: Feature[] = codes[0].includes("-")
    ? admin1.features.filter((f: { properties: { adm0: string } }) => f.properties.adm0 === (admin1.features.find((g: Feature) => g.properties.iso === codes[0]) as { properties: { adm0: string } }).properties.adm0)
    : world.features;
  const boxes = featuresOf(codes).flatMap((f) => mainParts(f));
  const ext = { w: Math.min(...boxes.map((b: Box) => b.west)), e: Math.max(...boxes.map((b: Box) => b.east)), s: Math.min(...boxes.map((b: Box) => b.south)), n: Math.max(...boxes.map((b: Box) => b.north)) };
  const inside = layer.filter((f) => mainParts(f).length && holdsPoint([[ext.w, ext.s], [ext.e, ext.n]], centreOf(f))).map((f) => f.properties.iso).filter((c) => /^[A-Z]{3}$|^[A-Z]{2}-[A-Z0-9]+$/.test(c));
  return [...new Set([...codes, ...inside])];
}

function regionStill(region: string, codes: string[]) {
  const slug = region.toLowerCase().replace(/[^a-z]+/g, "-");
  const dir = join(BENCH, "stories", `zz-region-${slug}-${process.pid}`);
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  // A regional choropleth colours the region, not a sample of it: every place of the same layer whose centre falls
  // inside the named places' extent joins, unmeasured-free. Synthetic figures: the first place leads at 90 per cent.
  const all = regionFill(codes);
  const rows = all.map((code, i) => [code, code, i === 0 ? 90 : 10 + ((i * 37) % 70)]);
  const top = `${codes[0]} had the highest share, 90 per cent.`;
  const sb = readFileSync(join(ASIA, "STORYBOARD.md"), "utf8")
    .replace(/^takeaway: .*$/m, `takeaway: "${top}"`)
    .replace(/^( {4}proves: ).*$/m, `$1"${top}"`)
    .replace(/^subject: .*$/m, `subject: "${codes[0]}, the highest share"`)
    .replace(/^limits: .*$/m, `limits: "${all.length} places; synthetic test figures."`);
  writeFileSync(join(dir, "STORYBOARD.md"), sb);
  for (const f of ["PALETTE.md", "DIRECTION.md"]) cpSync(join(ASIA, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f), { recursive: true });
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f), { recursive: true });
  writeFileSync(join(at, "data.json"), JSON.stringify({ schemaVersion: 1, slot: { id: "1", medium: "map", format: "static", chosen: "Choropleth" }, columns: [{ name: "place", type: "text" }, { name: "code", type: "text" }, { name: "share", type: "number" }], rows }));
  writeFileSync(join(at, "gestures.json"), JSON.stringify({ gestures: [{ do: "highlight", mark: codes[0] }] }));
  writeFileSync(
    join(at, "beat.mjs"),
    readFileSync(join(ASIA, "beat.mjs"), "utf8")
      .replace(/eyebrow: "[^"]*"/, `eyebrow: "Test · ${region}"`)
      .replace(/title: \[[^\]]*\]/, `title: [${JSON.stringify(top)}]`)
      .replace(/limits: \[[^\]]*\]/, `limits: ["Synthetic shares, ${all.length} places.", "Synthetic shares."]`)
      .replace(/alt: "[^"]*"/, `alt: ${JSON.stringify(`Choropleth map: ${top}`)}`),
  );
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
  const page = existsSync(join(at, "renders")) ? readdirSync(join(at, "renders")).find((f) => f.endsWith(".svg")) : undefined;
  const svg = page ? readFileSync(join(at, "renders", page), "utf8") : undefined;
  if (!process.env.KEEP_REGION_STILLS) rmSync(dir, { recursive: true, force: true });
  if (!svg) throw new Error(`${region}: no render:\n${`${run.stdout}${run.stderr}`.slice(-1500)}`);
  return svg;
}

// A place's name sits within two of its font sizes of its own outline; past that a reader gives it to the sea or a
// neighbour (U18: « AUS 90 % » 62 px east of Australia, « US-CA 90 % » 41 px under California).
function namesAdrift(svg: string) {
  return [...svg.matchAll(/<text data-geo-name="([^"]+)" x="([-\d.]+)" y="([-\d.]+)"[^>]*font-size="([\d.]+)"/g)].flatMap(([, key, sx, sy, fs]) => {
    const ring = svg.match(new RegExp(`<path data-geo-ring="${key}"[^>]* d="([^"]+)"`))?.[1];
    if (!ring) return [];
    const n = (ring.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2 === 1);
    const [x, y] = [Number(sx), Number(sy)];
    const gap = Math.hypot(Math.max(Math.min(...xs) - x, 0, x - Math.max(...xs)), Math.max(Math.min(...ys) - y, 0, y - Math.max(...ys)));
    return gap > 2 * Number(fs) ? [`name adrift: ${key} sits ${Math.round(gap)} px from its outline`] : [];
  });
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth still of each region", () => {
  for (const [region, codes] of Object.entries(REGIONS))
    it(`should leave no text collided or clipped and no empty frame in ${region}`, () => {
      const svg = regionStill(region, codes);
      expect([...frameDefects(svg, region).map((d) => `${d.kind}: ${d.detail}`), ...namesAdrift(svg)]).toEqual([]);
    }, 240_000);
});
