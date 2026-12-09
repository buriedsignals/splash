// Kit copy of proof/web-choropleth-europe-lowcarbon/bake.mjs; the key is read from the process
// environment first. The bake for the WEB choropleth beat: one Europe camera, one basemap capture per filed direction,
// every study country's shape projected to pixel space.
//
// This is the beat's own copy — the static sibling carries the same arithmetic and neither imports
// the other, which is the rule this tree keeps between beats.
//
// Same two defects fixed here as `map-quake-density/bake.mjs` and
// `mapmore-flow-danube/bake.mjs` both had to fix tonight: `dataviz-light` paints water GREY
// (overridden to the cartographic blue tint below), and a plate baked at one size drawn into a
// differently-sized box offsets every mark — this bake is only ever called at the exact size the
// still draws at.
//
// Usage:
// The plate is FROZEN BESIDE THE BEAT, for the same reason its data is: a basemap living in `/tmp`
// cannot be committed, so the delivered artifact could not be reproduced or audited — and MapTiler
// restyles, so a re-bake months later is a different picture under the same marks. The render calls
// this bake only when the beat's own plate folder is empty.
//
//   bun proof/web-choropleth-europe-lowcarbon/bake.mjs --size 860x760   # → proof/mapmore-dot-population/plate

import { EUROPE_CHOROPLETH_PLATE } from "./geo-frame.mjs";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { splashEnvPath } from "#shared/design-base/splash-root.mjs";
import { mapLibreSource } from "#shared/map-beat/maplibre-source.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

// Europe, near-square once projected (geo-discipline.md rule 12).
/** THE CAMERA HOLDS THE STUDY SET, and the study set is measured rather than eyeballed: each
 *  country's own LARGEST PART, which drops Réunion, Curaçao, Svalbard and the Azores without any of
 *  them being named. That box is −24,48..44,82°E, 34,57..71,09°N — Iceland west, TURKEY east (44,82°, further
 *  than Ukraine's 40,13°), Cyprus south, Nordkapp north — and the numbers below hold it with a hair
 *  to spare. The east edge is where the first version of this window was three degrees short, and it
 *  was found by measuring the declared WINDOW rather than the frame: the frame overshoots longitude
 *  by 22° at this aspect, so it hid a window too small for its own study set.
 *
 *  WHAT CHANGED, AND WHY IT WAS A DEFECT. The north edge was 68°, typed. Norway reaches 71,09°N and
 *  is one of the seven countries the headline counts, so the plate cut the top off a country the
 *  title names — and nothing was red, because `assertCameraReachesBounds` compares the frame against
 *  the TYPED box: a box too small for the study passes by construction.
 *
 *  RUSSIA IS THE ONE COUNTRY THIS FRAME DOES NOT HOLD WHOLE, and that is editorial rather than
 *  accidental: its largest part reaches 180°E and 77,7°N, so a frame that held it would be a world
 *  map with Europe in one corner. The page draws European Russia, says so, and the study-set guard
 *  in `render-directions-web.mjs` names it as the single declared exception instead of quietly
 *  widening for it. */
const BEAT = {
  // `--bounds west,south,east,north`: the box a study outside Europe needs (render-beat.mjs, geo-frame.mjs).
  bounds: (() => {
    const at = process.argv.indexOf("--bounds");
    if (at < 0) return EUROPE_CHOROPLETH_PLATE.map((p) => [...p]);
    const [w, s, e, n] = String(process.argv[at + 1]).split(",").map(Number);
    if (![w, s, e, n].every(Number.isFinite) || !(w < e && s < n)) throw new Error(`--bounds must be west,south,east,north; got ${process.argv[at + 1]}`);
    return [[w, s], [e, n]];
  })(),
  style: "dataviz-light",
};

/** ONE MAPLIBRE DRAWS BOTH HALVES. The page inlines the renderer out of `node_modules`; this used to
 *  fetch a version pinned by hand from unpkg, and one template had been left a whole MAJOR behind — so the
 *  plate under the marks and the live map over it were drawn by two different renderers, which is the one
 *  pair this format insists must be a single camera. It also put a network round trip inside an otherwise
 *  offline bake. Resolved from the lockfile now, so the version is a fact of the install. */
const { js: MAPLIBRE_JS, css: MAPLIBRE_CSS_TEXT } = mapLibreSource();

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : fallback;
};

const [width, height] = flag("--size", "860x760").split("x").map(Number);
const outDir = flag("--out", join(HERE, "plate"));
const countriesPath = flag("--countries", join(HERE, "countries.geojson"));
const settleMs = Number(flag("--settle", "20000"));
const keyPath = flag("--env", splashEnvPath(HERE));
/** THE PLATE IS BAKED ONCE PER GROUND, not once per beat. A directed beat renders under three filed
 *  directions and two of them sit on a light ground while `nocturne` sits on a deep navy: a light
 *  basemap under a dark plate is the one thing `the-basemap-gives-up-its-contrast` forbids, because
 *  the basemap then has more contrast against the page than the marks do. MapTiler publishes both
 *  sides of its own dataviz style, so the ground chooses the plate. */
const styleFlag = flag("--style", null);
/** THE PLATE IS BAKED IN THE DIRECTION'S OWN TINTS, and that is what makes a MapTiler basemap
 *  compatible with a filed direction at all. `the-basemap-gives-up-its-contrast` cannot be satisfied
 *  by picking between two published styles: `dataviz-dark` paints dark land under a LIGHT blue sea,
 *  which on `nocturne`'s deep navy makes the water the loudest thing on the page. So the caller hands
 *  the water and land tints it has derived from the direction, and the bake paints MapTiler's own
 *  geometry with them before the shutter. The geography is MapTiler's; the palette is the beat's. */
const waterFlag = flag("--water", null);
const landFlag = flag("--land", null);

function resolveChrome() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  const cache = join(homedir(), ".cache/puppeteer/chrome");
  if (existsSync(cache))
    for (const build of readdirSync(cache).sort().reverse())
      candidates.push(
        join(cache, build, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        join(cache, build, "chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        join(cache, build, "chrome-linux64/chrome"),
      );
  candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
  const found = candidates.find((path) => existsSync(path));
  if (!found)
    throw new Error(
      `no Chrome to capture with. Looked in:\n  ${candidates.join("\n  ")}\nSet CHROME_PATH, or run: bunx puppeteer browsers install chrome`,
    );
  return found;
}

function parseEnvFile(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\S+)\s*$/.exec(line);
    if (match) env[match[1]] = match[2];
  }
  return env;
}

// What the camera already knows, and what `geometry.json` used to throw away. Every downstream
// "big enough / too big / too close together" decision needs these three numbers; without them each
// one is re-guessed as a pixel constant tuned by eye against this beat's own extent.

/** The extent ACTUALLY shown, which is NOT the bounds that were asked for: `fitBounds` fits the
 * bounds inside the box on whichever axis binds first, so the other axis always overshoots. @parity */
function frameCornersOf(topLeft, bottomRight) {
  return { west: topLeft.lng, north: topLeft.lat, east: bottomRight.lng, south: bottomRight.lat };
}

/** Web-Mercator northing for a latitude, in world units where a full turn of longitude is 2π. @parity */
function mercY(latDeg) {
  return Math.log(Math.tan(Math.PI / 4 + (latDeg * Math.PI) / 360));
}

/** How wide the world draws at this zoom (512px at zoom 0, doubling each level), and what one drawn
 * pixel is worth in degrees and in metres at the frame's own centre latitude. @parity */
function cameraFacts(zoom, corners) {
  const worldWidthPx = 512 * 2 ** zoom;
  const centreLat = (corners.north + corners.south) / 2;
  return {
    worldWidthPx: Math.round(worldWidthPx * 10) / 10,
    degreesPerPixel: Number((360 / worldWidthPx).toPrecision(6)),
    metresPerPixel: Number(((40075016.686 * Math.cos((centreLat * Math.PI) / 180)) / worldWidthPx).toPrecision(6)),
  };
}

/** The least frame height, at this width, that holds this latitude range without cropping — the
 * Mercator world's own aspect over that range. The message a shortfall throws is only useful if the
 * number in it ACTUALLY fixes the frame, and a constant tuned against one beat's [-60°, 78°]
 * (`width * 0.5685`) is wrong at every other range. Measured: this derivation and that constant
 * differ by one pixel at 836px, so replacing it moved no plate. @parity */
function minFrameHeightPx(width, south, north) {
  return Math.ceil((width * (mercY(north) - mercY(south))) / (2 * Math.PI));
}

/** THE WORLD MUST FILL THE FRAME'S WIDTH. Under it, MapLibre draws a repeat continent inside the
 * picture carrying none of this beat's marks, and a reader can reasonably read the bare copy as a
 * place with no data — measured once at 836 × 300, where 37% of the picture was un-binned repeat.
 * `renderWorldCopies: false` is not the fix: it clamps the camera instead, which silently dropped
 * 1,057 of 14,175 events. @parity */
function assertWorldFillsFrame(camera, width) {
  if (camera.worldWidthPx >= width - 1) return;
  throw new Error(
    `this plate would not fill its frame: the world draws ${camera.worldWidthPx.toFixed(1)}px wide inside ` +
      `${width}px (${((camera.worldWidthPx / width) * 100).toFixed(0)}%).`,
  );
}

/** …AND THE FRAME MUST REACH THE BOUNDS THAT WERE ASKED FOR, or the study area is silently cropped
 * instead. The two travel together, always: either one alone can be satisfied by a plate that lies.
 * @parity */
function assertCameraReachesBounds(frameCorners, bounds, width) {
  const [[askedWest, askedSouth], [askedEast, askedNorth]] = bounds;
  const shortfall = [];
  if (frameCorners.south > askedSouth + 0.01)
    shortfall.push(`south edge is ${frameCorners.south.toFixed(2)}°, asked for ${askedSouth}°`);
  if (frameCorners.north < askedNorth - 0.01)
    shortfall.push(`north edge is ${frameCorners.north.toFixed(2)}°, asked for ${askedNorth}°`);
  if (frameCorners.west > askedWest + 0.01)
    shortfall.push(`west edge is ${frameCorners.west.toFixed(2)}°, asked for ${askedWest}°`);
  if (frameCorners.east < askedEast - 0.01)
    shortfall.push(`east edge is ${frameCorners.east.toFixed(2)}°, asked for ${askedEast}°`);
  if (shortfall.length === 0) return;
  throw new Error(
    `this plate crops the study area — ${shortfall.join("; ")}. A ${width}px-wide frame needs at least ` +
      `${minFrameHeightPx(width, askedSouth, askedNorth)}px of height to hold ${askedSouth}°–${askedNorth}° without cropping.`,
  );
}

const MAPTILER_KEY_ALIASES = ["MAPTILER_API_KEY", "REMOTION_MAPTILER_KEY", "VITE_MAPTILER_KEY"];
// The process environment first (the harness passes its own to every render), the file second.
const fromEnv = process.env.MAPTILER_KEY ?? MAPTILER_KEY_ALIASES.map((a) => process.env[a]).find(Boolean);
const env = fromEnv || !existsSync(keyPath) ? {} : parseEnvFile(await readFile(keyPath, "utf8"));
const key = fromEnv ?? env.MAPTILER_KEY ?? MAPTILER_KEY_ALIASES.map((a) => env[a]).find(Boolean);
if (!key) throw new Error(`no MAPTILER_KEY in the environment nor in ${keyPath}`);

const collection = JSON.parse(await readFile(countriesPath, "utf8"));
const shapes = collection.features.map((f) => ({
  key: f.properties.ADM0_A3,
  name: f.properties.NAME_FR ?? f.properties.NAME,
  geometry: f.geometry,
}));

/**
 * Polygon PARTS, not a flattened ring list: each part is its own `[outer, ...holes]`. A flattened
 * list loses which rings belong to which part — for a MultiPolygon shape (France's mainland +
 * Corsica, this beat's own caught defect: every dot for France landed crammed onto Corsica's tiny
 * bbox because the flattened list's second ring, Corsica's own outer boundary, was read as a HOLE
 * to cut out of whichever ring happened to sort first). Kept nested here so `geo-dot.ts`'s own
 * scatter can sample each disjoint landmass on its own bbox, with its own holes.
 */
function partsOf(geometry) {
  return geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates];
}

const browser = await puppeteer.launch({
  headless: true,
  executablePath: resolveChrome(),
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--hide-scrollbars"],
});
const page = await browser.newPage();
await page.setViewport({ width, height, deviceScaleFactor: 2 });
await page.setContent(
  `<!doctype html><html><head>
<style>${MAPLIBRE_CSS_TEXT}</style>
<script>${MAPLIBRE_JS}</script>
<style>html,body{margin:0;padding:0}#map{width:${width}px;height:${height}px}</style>
</head><body><div id="map"></div></body></html>`,
  { waitUntil: "load" },
);
await page.waitForFunction("window.maplibregl !== undefined", { timeout: 60000 });

const gate = await page.evaluate(
  async ({ key, style, bounds, settleMs, width, height, water, land }) => {
    const map = new maplibregl.Map({
      container: "map",
      style: `https://api.maptiler.com/maps/${style}/style.json?key=${key}`,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      bounds,
      fitBoundsOptions: { padding: 0, animate: false },
    });
    window.__map = map;
    await new Promise((resolve) => map.once("style.load", resolve));

    const hidden = [];
    // WHAT A DIRECTED PLATE KEEPS IS LAND, WATER AND COASTLINE — nothing else. Labels and borders go
    // because the beat draws its own; landcover, hillshade and every other texture layer goes because
    // a directed plate is a GROUND, and a ground with forest patches and relief shading in it has
    // more contrast against the page than the marks the beat puts on top. Measured: with landcover
    // left in, a navy plate came back mottled grey across the whole continent.
    const TEXTURE = /landcover|landuse|wood|forest|grass|park|scrub|sand|glacier|snow|ice|hillshade|shadow|highlight|pier|aeroway|building|tunnel|bridge|road|rail|path|ferry|transit/i;
    for (const layer of map.getStyle().layers)
      if (
        layer.type === "symbol" ||
        layer.type === "hillshade" ||
        layer.type === "raster" ||
        layer.type === "line" ||
        /border|boundary|admin/i.test(layer.id) ||
        (TEXTURE.test(layer.id) && !/water/i.test(layer.id))
      ) {
        map.setLayoutProperty(layer.id, "visibility", "none");
        hidden.push(layer.id);
      }
    // Defect fixed tonight: `dataviz-light` paints water GREY — indistinguishable from a no-data
    // grey (geo-discipline.md rule 7). Force the cartographic-convention blue tint.
    const waterInk = water ?? "#aac9e0";
    for (const layer of map.getStyle().layers)
      if (layer.type === "fill" && /water|ocean|sea|river|lake/i.test(layer.id))
        map.setPaintProperty(layer.id, "fill-color", waterInk);
    // Every remaining fill the style paints the GROUND with — background, land, landcover — takes the
    // caller's land tint. Named by pattern rather than by a list of ids, because MapTiler renames
    // layers between style versions and a hard-coded list fails silently when it does.
    if (land)
      for (const layer of map.getStyle().layers) {
        if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", land);
        else if (layer.type === "fill" && /land|background|earth/i.test(layer.id) && !/water/i.test(layer.id))
          map.setPaintProperty(layer.id, "fill-color", land);
      }

    const started = Date.now();
    const how = await new Promise((resolve) => {
      let done = false;
      const finish = (how) => {
        if (!done) {
          done = true;
          resolve(how);
        }
      };
      map.once("idle", () => finish("idle"));
      setTimeout(() => finish("settle"), settleMs);
    });
    return {
      how,
      ms: Date.now() - started,
      hidden: hidden.length,
      zoom: map.getZoom(),
      topLeft: map.unproject([0, 0]),
      bottomRight: map.unproject([width, height]),
    };
  },
  { key, style: styleFlag ?? BEAT.style, bounds: BEAT.bounds, settleMs, width, height, water: waterFlag, land: landFlag },
);

const frameCorners = frameCornersOf(gate.topLeft, gate.bottomRight);
const camera = cameraFacts(gate.zoom, frameCorners);
assertWorldFillsFrame(camera, width);
assertCameraReachesBounds(frameCorners, BEAT.bounds, width);

await mkdir(outDir, { recursive: true });
const platePath = join(outDir, "plate.png");
await page.screenshot({ path: platePath, clip: { x: 0, y: 0, width, height } });

const payload = shapes.map((s) => ({ key: s.key, parts: partsOf(s.geometry) }));

const projected = await page.evaluate((shapes) => {
  const map = window.__map;
  const at = (lng, lat) => {
    const p = map.project([lng, lat]);
    return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
  };
  return shapes.map((shape) => ({
    key: shape.key,
    parts: shape.parts.map((part) => part.map((ring) => ring.map(([lng, lat]) => at(lng, lat)))),
  }));
}, payload);

await browser.close();

// ── Cull and thin, in node ────────────────────────────────────────────────────────────────────
const frame = { width, height };
const minGap = 0.6;

function simplifyRing(ring, gap) {
  if (ring.length <= 3) return ring;
  const kept = [ring[0]];
  for (let i = 1; i < ring.length - 1; i++) {
    const last = kept[kept.length - 1];
    const point = ring[i];
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= gap) kept.push(point);
  }
  kept.push(ring[ring.length - 1]);
  return kept.length >= 3 ? kept : ring.slice(0, 3);
}
function keepRing(ring, frame, margin = 40) {
  if (ring.length < 3) return false;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (maxX - minX > frame.width * 3) return false;
  return maxX >= -margin && minX <= frame.width + margin && maxY >= -margin && minY <= frame.height + margin;
}

const shapesOut = projected.map((s) => {
  // Cull ring by ring but keep the PART structure: a part is dropped only once every one of its
  // own rings (its outer boundary included) is off-frame — a hole surviving without its own outer
  // would be nonsensical, but this never drops a disjoint landmass (Corsica, an overseas department)
  // just because it is culled to nothing separately from the mainland part.
  const parts = [];
  for (const part of s.parts) {
    const rings = [];
    for (const ring of part) {
      if (!keepRing(ring, frame)) continue;
      rings.push(simplifyRing(ring, minGap));
    }
    if (rings.length > 0) parts.push(rings);
  }
  return { key: s.key, parts };
});

const empty = shapesOut.filter((s) => s.parts.length === 0).map((s) => s.key);

const geometry = {
  frame,
  bounds: BEAT.bounds,
  style: styleFlag ?? BEAT.style,
  water: waterFlag ?? null,
  land: landFlag ?? null,
  gatedBy: gate.how,
  zoom: Math.round(gate.zoom * 1000) / 1000,
  frameCorners,
  worldWidthPx: camera.worldWidthPx,
  degreesPerPixel: camera.degreesPerPixel,
  metresPerPixel: camera.metresPerPixel,
  shapes: shapesOut,
};
const geometryPath = join(outDir, "geometry.json");
await writeFile(geometryPath, JSON.stringify(geometry));

console.log(
  `gated by ${gate.how} in ${gate.ms}ms · hid ${gate.hidden} basemap layers · zoom ${geometry.zoom}\n` +
    `plate    → ${platePath}\n` +
    `geometry → ${geometryPath}  ${shapesOut.length} shapes\n` +
    `off-frame entirely: ${empty.length ? empty.join(", ") : "none"}`,
);
