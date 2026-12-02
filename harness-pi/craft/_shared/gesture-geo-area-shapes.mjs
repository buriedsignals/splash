// The AREA maps' geometry, one function per variant, in one place every format's component draws from: the
// choropleth's frozen country shapes in an equal-area projection, the tile cartogram's designed square grid, the hex
// cartogram's designed hexagon grid, and a dot map's points over the same land. Forked from the per-type kits
// (static/cartogram…/tile-grid.mjs GRID, static/hex-grid…/render-beat.mjs EUROPE_GRID, the choropleth's shapes.geojson
// and window) so the four variants share one layout contract:
//
//   layoutCells(variant, { rows, shapes, grid, points, box }) → { cells, land, dots, box }
//     cells  [{ key, name, value, d, seat: { x, y }, size }] — one drawn place per study row (value null = no data)
//     land   [{ d }] — land outside the study (choropleth, dot map), drawn as ground furniture, never a mark
//     dots   [{ x, y, key }] — a dot map's points, key = the group the dot belongs to
//
// The shapes are the world's (Natural Earth admin-0), framed on the study: a study of places the Europe file held keeps
// the Europe window it was measured in; any other is framed on its own region, or on the world in Equal Earth when it
// spans most of it (sealed3 ur-africa-map, 2026-11-27: an Africa map was refused for want of shapes).
//
// Everything is pure: the caller (render-beat, Node) reads shapes.geojson and passes it in. Browser-safe.

import { codeFor } from "./country-names.mjs";
import { cameraFor, EUROPE_CODES, EUROPE_WINDOW } from "./geo-frame.mjs";

/** The tile cartogram's designed layout (static/cartogram-area-distortion-and-tile-cartogram/tile-grid.mjs). */
export const TILE_GRID = [
  "..  ISL ..  ..  ..  ..  ..  ..  NOR SWE FIN ..",
  "..  ..  ..  ..  ..  ..  ..  ..  ..  ..  EST ..",
  "..  ..  IRL GBR DNK ..  ..  ..  ..  LVA RUS ..",
  "..  ..  ..  ..  NLD DEU POL LTU BLR ..  ..  ..",
  "..  ..  ..  BEL LUX CZE SVK UKR ..  ..  ..  ..",
  "PRT ESP FRA CHE AUT HUN MDA ..  ..  ..  ..  ..",
  "..  ..  ..  ITA SVN HRV SRB ROU ..  ..  ..  ..",
  "..  ..  ..  MLT MNE BIH MKD BGR ..  ..  ..  ..",
  "..  ..  ..  ..  ..  ALB GRC TUR CYP ..  ..  ..",
];

/** The hex cartogram's designed layout (static/hex-grid-…/render-beat.mjs EUROPE_GRID); odd rows sit half right. */
export const HEX_GRID = [
  ".   ISL .   .   NOR SWE FIN .",
  ".   .   IRL DNK .   EST LVA .",
  ".   .   NLD DEU POL LTU UKR .",
  ".   BEL LUX CHE CZE SVK HUN ROU",
  "PRT ESP FRA LIE AUT SVN HRV BGR",
  ".   .   MLT ITA .   GRC CYP .",
];

/** The choropleth's window (static/choropleth/bake.mjs BEAT.bounds): Europe and its neighbours. */
export const WINDOW = { west: -25, south: 34, east: 42, north: 68 };

const RAD = Math.PI / 180;
const LON0 = 10 * RAD;
const LAT0 = 52 * RAD;

/** Lambert azimuthal equal-area on Europe (the projection the cartogram's area reading uses): x east, y SOUTH. */
export function laea(lon, lat) {
  const l = lon * RAD;
  const p = lat * RAD;
  const k = Math.sqrt(2 / (1 + Math.sin(LAT0) * Math.sin(p) + Math.cos(LAT0) * Math.cos(p) * Math.cos(l - LON0)));
  return [k * Math.cos(p) * Math.sin(l - LON0), -k * (Math.cos(LAT0) * Math.sin(p) - Math.sin(LAT0) * Math.cos(p) * Math.cos(l - LON0))];
}

export { EUROPE_CODES };

/** Lambert azimuthal equal-area centred anywhere, x east, y SOUTH; `seen` drops the far side of the globe. */
function laeaAt(lonDeg, latDeg) {
  const l0 = lonDeg * RAD;
  const p0 = latDeg * RAD;
  const cosc = (lon, lat) => Math.sin(p0) * Math.sin(lat * RAD) + Math.cos(p0) * Math.cos(lat * RAD) * Math.cos(lon * RAD - l0);
  return {
    project(lon, lat) {
      const l = lon * RAD;
      const p = lat * RAD;
      const k = Math.sqrt(2 / (1 + cosc(lon, lat)));
      return [k * Math.cos(p) * Math.sin(l - l0), -k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0))];
    },
    seen: (lon, lat) => cosc(lon, lat) > -0.1,
  };
}

/** Equal Earth (Šavrič, Patterson & Jenny 2018): the world in equal area, x east, y SOUTH. */
export function equalEarth(lon, lat) {
  const [A1, A2, A3, A4, M] = [1.340264, -0.081106, 0.000893, 0.003796, Math.sqrt(3) / 2];
  const t = Math.asin(M * Math.sin(lat * RAD));
  const t2 = t * t;
  const t6 = t2 * t2 * t2;
  return [(lon * RAD * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), -t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
}

const edgesOf = ({ west, south, east, north }, project) => {
  const out = [];
  for (let i = 0; i <= 20; i++) {
    const lon = west + ((east - west) * i) / 20;
    const lat = south + ((north - south) * i) / 20;
    out.push(project(lon, south), project(lon, north), project(west, lat), project(east, lat));
  }
  return out;
};

const EUROPE_FRAME = { name: "europe", project: laea, seen: laeaAt(10, 52).seen, edges: null };
const WORLD_WINDOW = { west: -180, south: -56, east: 180, north: 84 };
const WORLD_FRAME = { name: "world", project: equalEarth, seen: () => true, edges: edgesOf(WORLD_WINDOW, equalEarth) };

const outerRings = (geometry) => polygonsOf(geometry).map((p) => p[0]);
/** A place's main rings: its largest and any at least a fifth its size (France without Guiana, Norway without Svalbard). */
function mainRings(ft) {
  const rings = outerRings(ft.geometry);
  const big = Math.max(...rings.map((r) => Math.abs(ringArea(r))));
  return rings.filter((r) => Math.abs(ringArea(r)) >= big / 5);
}
/** Min and max of a list too long to spread into Math.min(...) (an outline per row is ~10⁵ vertices). */
function extent(values) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

/** The frame around lon/lat points: a regional equal-area window, or the world when they span most of it. */
function frameAround(points, floor = 3) {
  if (!points.length) return EUROPE_FRAME;
  // Longitudes unwrapped around their circular mean, so a study across the date line stays one region.
  const sx = points.reduce((t, [lon]) => t + Math.sin(lon * RAD), 0);
  const cx = points.reduce((t, [lon]) => t + Math.cos(lon * RAD), 0);
  const ref = Math.atan2(sx, cx) / RAD;
  const lons = points.map(([lon]) => ref + ((((lon - ref) % 360) + 540) % 360) - 180);
  const lats = points.map(([, lat]) => lat);
  const [w, e] = extent(lons);
  const [s, n] = extent(lats);
  if (e - w > 160 || n - s > 110) return WORLD_FRAME;
  const padLon = Math.max((e - w) * 0.12, floor);
  const padLat = Math.max((n - s) * 0.12, floor);
  const win = { west: w - padLon, east: e + padLon, south: Math.max(-85, s - padLat), north: Math.min(85, n + padLat) };
  const proj = laeaAt((w + e) / 2, (s + n) / 2);
  return { name: "region", project: proj.project, seen: proj.seen, edges: edgesOf(win, proj.project) };
}

/**
 * The frame a study is drawn in: the Europe window when every place is one the Europe file held and reaches into that
 * window (the maps measured on Europe stay as they were), otherwise the places' own region, or the world.
 */
export function frameFor(features, points = []) {
  if (points.length)
    return points.every((p) => p.lon >= WINDOW.west && p.lon <= WINDOW.east && p.lat >= WINDOW.south && p.lat <= WINDOW.north)
      ? EUROPE_FRAME
      : frameAround(points.map((p) => [p.lon, p.lat]));
  // The camera decision is geo-frame's, so the projection and the camera never disagree (plan U13).
  if (cameraFor(features, features.map((ft) => ft.properties.iso)) === EUROPE_WINDOW) return EUROPE_FRAME;
  // One country's regions are the whole subject: a 3° floor, set so a small country keeps its neighbours, was wider
  // than Switzerland and drew its 26 cantons as a speck in Europe (stress-n web, 2026-11-28).
  const regional = features.length > 0 && features.every((ft) => /^[A-Z]{2}-/.test(ft.properties.iso));
  return frameAround(features.flatMap((ft) => mainRings(ft).flat()), regional ? 0.1 : 3);
}

const cellsOfGrid = (grid, sep) => {
  const out = [];
  grid.forEach((line, row) =>
    line.trim().split(/\s+/).forEach((code, col) => {
      if (code !== sep) out.push({ code, row, col });
    }),
  );
  return out;
};

/** The grid codes a variant can place: the beat's own grid, the designed Europe grid when it holds every row, else a grid
 *  generated from the rows' own places (a story outside Europe gets a grid of its own, never a refusal). */
export const gridCodes = (variant, grid, rows, shapes) => {
  const hex = variant === "hex-grid-spatial-binning-and-hex-cartogram";
  return cellsOfGrid(resolveGrid(variant, { rows, grid, shapes }), hex ? "." : "..").map((c) => c.code);
};

function fit(points, box, pad = 0) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((box.width - 2 * pad) / (x1 - x0 || 1), (box.height - 2 * pad) / (y1 - y0 || 1));
  const ox = box.x + (box.width - (x1 - x0) * k) / 2 - x0 * k;
  const oy = box.y + (box.height - (y1 - y0) * k) / 2 - y0 * k;
  return { k, at: ([x, y]) => [ox + x * k, oy + y * k], width: (x1 - x0) * k, height: (y1 - y0) * k };
}

/** A study's features in the map file, with the rows the file holds no shape for. */
function featuresOf(rows, shapes) {
  const byIso = new Map((shapes?.features ?? []).filter((ft) => ft.properties?.iso && ft.properties.iso !== "-99").map((ft) => [ft.properties.iso, ft]));
  // One outline per place, however many rows (one per year) name it: sealed5-cc-oceanie's 4850 rows were 194 places.
  return { found: [...new Set(rows.map((r) => byIso.get(r.key)).filter(Boolean))], byIso };
}

/** Where a place sits in a frame: the seat of its largest visible ring, projected. */
function projectedSeat(ft, frame) {
  const rings = outerRings(ft.geometry).filter((r) => r.every(([lon, lat]) => frame.seen(lon, lat)));
  if (!rings.length) return null;
  const big = rings.reduce((a, b) => (Math.abs(ringArea(b)) > Math.abs(ringArea(a)) ? b : a), rings[0]);
  return seatOf(big.map(([lon, lat]) => frame.project(lon, lat)));
}

/**
 * A tile or hex grid generated from the places themselves: each seat scaled onto a lattice a third larger than the
 * places need, then, central places first, each takes the free cell nearest its own position. Returned in the designed
 * grids' text form, so the rest of the layout reads it the same way.
 */
export function generatedGrid(variant, rows, shapes, aspect) {
  const hex = variant === "hex-grid-spatial-binning-and-hex-cartogram";
  const sep = hex ? "." : "..";
  const { found } = featuresOf(rows, shapes);
  const frame = frameFor(found);
  const placed = found.map((ft) => ({ code: ft.properties.iso, at: projectedSeat(ft, frame) })).filter((p) => p.at);
  if (!placed.length) return [];
  const xs = placed.map((p) => p.at[0]);
  const ys = placed.map((p) => p.at[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const w = Math.max(...xs) - x0 || 1;
  const h = Math.max(...ys) - y0 || 1;
  const n = placed.length;
  // The lattice leans toward the frame's own shape (a tall Africa in a wide frame would get cells too small to hold
  // their codes), halfway in log terms, so the geography is squeezed but still read as itself.
  const lean = aspect > 0 ? Math.sqrt((w / h) * aspect) : w / h;
  const cols = Math.max(1, Math.round(Math.sqrt(n * 1.35 * lean)));
  const nrows = Math.max(1, Math.ceil((n * 1.35) / cols));
  const target = (p) => [((p.at[0] - x0) / w) * (cols - 1), ((p.at[1] - y0) / h) * (nrows - 1)];
  const centre = [(cols - 1) / 2, (nrows - 1) / 2];
  const order = placed
    .map((p) => ({ ...p, t: target(p) }))
    .sort((a, b) => Math.hypot(a.t[0] - centre[0], a.t[1] - centre[1]) - Math.hypot(b.t[0] - centre[0], b.t[1] - centre[1]) || a.code.localeCompare(b.code));
  const taken = new Map();
  const cx = (col, row) => col + (hex && row % 2 !== 0 ? 0.5 : 0);
  for (const p of order) {
    let best = null;
    for (let row = -2; row < nrows + 2; row++)
      for (let col = -2; col < cols + 2; col++) {
        if (taken.has(`${col},${row}`)) continue;
        const d = Math.hypot(cx(col, row) - p.t[0], (hex ? 0.866 : 1) * (row - p.t[1]));
        if (!best || d < best.d - 1e-9) best = { col, row, d };
      }
    taken.set(`${best.col},${best.row}`, p.code);
  }
  const cells = [...taken].map(([k, code]) => {
    const [col, row] = k.split(",").map(Number);
    return { col, row, code };
  });
  // Rows shift by an even count, so a hex grid's odd rows stay the ones set half right.
  const minRow = Math.min(...cells.map((c) => c.row));
  const shiftRow = minRow - (((minRow % 2) + 2) % 2);
  const minCol = Math.min(...cells.map((c) => c.col));
  const lines = [];
  for (const c of cells) {
    const r = c.row - shiftRow;
    while (lines.length <= r) lines.push([]);
    lines[r][c.col - minCol] = c.code;
  }
  const width = Math.max(...lines.map((l) => l.length));
  return lines.map((l) => Array.from({ length: width }, (_, i) => l[i] ?? sep).join(" "));
}

/** Edit distance between two codes, for naming the codes a mistyped one was likely meant as. */
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** The known codes nearest a code no shape holds: its alias first (UK -> GBR), then the closest spellings. */
function nearestCodes(code, features) {
  const alias = codeFor(code, features);
  const known = [...new Set(features.map((f) => f.properties?.iso).filter((c) => c && c !== "-99"))];
  const close = known
    .map((c) => ({ c, d: editDistance(code.toUpperCase(), c) }))
    .filter((x) => x.d <= 2)
    .sort((a, b) => a.d - b.d || a.c.localeCompare(b.c))
    .map((x) => x.c);
  return [...new Set([alias, ...close].filter(Boolean))].slice(0, 3);
}

/**
 * The layout a per-type hex or tile kit draws when its beat gives none (plan U17): the designed Europe grid when it
 * holds every code, else one generated from the places, as the gesture path does. A code no shape holds is refused
 * with the codes it was likely meant as, rather than surfacing later as "the layout has no cell for".
 */
export function defaultGrid(variant, codes, shapes, aspect) {
  const hex = variant === "hex-grid-spatial-binning-and-hex-cartogram";
  const designed = hex ? HEX_GRID : TILE_GRID;
  const inDesigned = new Set(cellsOfGrid(designed, hex ? "." : "..").map((c) => c.code));
  if (codes.every((c) => inDesigned.has(c))) return designed;
  const features = shapes?.features ?? [];
  const known = new Set(features.map((f) => f.properties?.iso));
  const unknown = codes.filter((c) => !known.has(c));
  if (unknown.length)
    throw new Error(
      `no map shape holds ${unknown.map((c) => {
        const near = nearestCodes(c, features);
        return near.length ? `${c} (did you mean ${near.join(", ")}?)` : c;
      }).join("; ")}: key the rows on ISO 3166-1 alpha-3 codes (or ISO 3166-2 for regions), or pass a grid that places them`,
    );
  return generatedGrid(variant, codes.map((key) => ({ key })), shapes, aspect);
}

/** Where a set of places sits, [lon, lat]: the mean of their main outlines' centres. Seats a generated grid over them. */
export function placesCentre(codes, shapes) {
  const { found } = featuresOf(codes.map((key) => ({ key })), shapes);
  const centres = found.map((ft) => {
    const pts = mainRings(ft).flat();
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  });
  if (!centres.length) return null;
  return [0, 1].map((i) => centres.reduce((s, c) => s + c[i], 0) / centres.length);
}

/** The grid a tile or hex layout uses (see gridCodes). */
function resolveGrid(variant, { rows, grid, shapes, aspect }) {
  if (grid) return grid;
  const designed = variant === "hex-grid-spatial-binning-and-hex-cartogram" ? HEX_GRID : TILE_GRID;
  if (!rows?.length || !shapes) return designed;
  const sep = variant === "hex-grid-spatial-binning-and-hex-cartogram" ? "." : "..";
  const codes = new Set(cellsOfGrid(designed, sep).map((c) => c.code));
  return rows.every((r) => codes.has(r.key)) ? designed : generatedGrid(variant, rows, shapes, aspect);
}

const polygonsOf = (geometry) => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : []);
const ringArea = (ring) => ring.reduce((s, [x, y], i) => {
  const [u, v] = ring[(i + 1) % ring.length];
  return s + (x * v - u * y);
}, 0) / 2;

/** Distance from a point to a ring's edges, signed: positive inside, negative outside. */
function edgeDistance(x, y, ring) {
  let inside = false;
  let d = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const dx = bx - ax;
    const dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return inside ? d : -d;
}

/**
 * Where a place's ring and name sit: the point of its outline farthest from every edge (the pole of inaccessibility,
 * found by quadtree refinement). sealed2-wp-europe-map (12B, 2026-11-25): the vertex mean of Finland's detailed coast
 * fell in the Bothnian Bay, and the ring circled the sea.
 */
export function seatOf(ring) {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const [[x0, x1], [y0, y1]] = [extent(xs), extent(ys)];
  const size = Math.min(x1 - x0, y1 - y0);
  if (!(size > 0)) return [(x0 + x1) / 2, (y0 + y1) / 2];
  const precision = size / 200;
  const cell = (x, y, h) => {
    const d = edgeDistance(x, y, ring);
    return { x, y, h, d, max: d + h * Math.SQRT2 };
  };
  let best = cell((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const queue = [];
  for (let x = x0; x < x1; x += size) for (let y = y0; y < y1; y += size) queue.push(cell(x + size / 2, y + size / 2, size / 2));
  while (queue.length) {
    queue.sort((a, b) => a.max - b.max);
    const c = queue.pop();
    if (c.d > best.d) best = c;
    if (c.max - best.d <= precision) continue;
    const h = c.h / 2;
    queue.push(cell(c.x - h, c.y - h, h), cell(c.x + h, c.y - h, h), cell(c.x - h, c.y + h, h), cell(c.x + h, c.y + h, h));
  }
  return [best.x, best.y];
}

/** A grid of squares or hexes: the designed cartograms. Every row must have a cell (the runner joins loud). */
function layoutGrid(variant, { rows, grid, shapes, box }) {
  const hex = variant === "hex-grid-spatial-binning-and-hex-cartogram";
  const all = cellsOfGrid(resolveGrid(variant, { rows, grid, shapes, aspect: box ? box.width / box.height : undefined }), hex ? "." : "..");
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const off = rows.filter((r) => !all.some((c) => c.code === r.key)).map((r) => r.key);
  if (off.length) throw new Error(`the grid has no cell for ${off.join(", ")}; it places ${all.map((c) => c.code).join(" ")}: leave those rows out (and say so in limits), or pass your own grid`);
  const placed = all.filter((c) => byKey.has(c.code));
  const minCol = Math.min(...placed.map((c) => c.col));
  const minRow = Math.min(...placed.map((c) => c.row));
  const cols = Math.max(...placed.map((c) => c.col)) - minCol + 1;
  const nrows = Math.max(...placed.map((c) => c.row)) - minRow + 1;
  const ROOT3 = Math.sqrt(3);
  let w;
  let h;
  if (hex) {
    w = Math.min(box.width / (cols + 0.5), (box.height / (nrows * 0.75 + 0.25)) * (ROOT3 / 2));
    h = (w * 2) / ROOT3;
  } else {
    w = Math.min(box.width / cols, box.height / nrows);
    h = w;
  }
  const gridW = hex ? (cols + 0.5) * w : cols * w;
  const gridH = hex ? nrows * 0.75 * h + 0.25 * h : nrows * h;
  const ox = box.x + (box.width - gridW) / 2;
  const oy = box.y + (box.height - gridH) / 2;
  const cells = placed.map((c) => {
    const col = c.col - minCol;
    const row = c.row - minRow;
    const r = byKey.get(c.code);
    let cx;
    let cy;
    let d;
    if (hex) {
      cx = ox + (col + (c.row % 2 === 1 ? 0.5 : 0) + 0.5) * w;
      cy = oy + row * 0.75 * h + h / 2;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = RAD * (60 * i - 90);
        return [cx + (w / 2) * Math.cos(a) * (2 / ROOT3) * (ROOT3 / 2), cy + (h / 2) * Math.sin(a)];
      });
      d = `M ${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z`;
    } else {
      const gap = Math.max(1, w * 0.06);
      const x = ox + col * w + gap / 2;
      const y = oy + row * h + gap / 2;
      cx = x + (w - gap) / 2;
      cy = y + (h - gap) / 2;
      d = `M ${x.toFixed(1)} ${y.toFixed(1)} h ${(w - gap).toFixed(1)} v ${(h - gap).toFixed(1)} h ${(-(w - gap)).toFixed(1)} Z`;
    }
    return { key: r.key, name: r.name, value: r.value, d, seat: { x: cx, y: cy }, size: w };
  });
  return { cells, land: [], dots: [], box, cellSize: w };
}

/** Country shapes in LAEA, fitted to the window: study rows are cells, the rest of the window is land. */
function layoutShapes({ rows, shapes, box, points = [], groups = [] }) {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const features = (shapes?.features ?? []).filter((ft) => ft.properties?.iso && ft.properties.iso !== "-99");
  const known = new Set(features.map((ft) => ft.properties.iso));
  const frame = frameFor(
    features.filter((ft) => byKey.has(ft.properties.iso)),
    points,
  );
  const corners = [];
  if (frame.edges) corners.push(...frame.edges);
  else
    for (let i = 0; i <= 10; i++) {
      const lon = WINDOW.west + ((WINDOW.east - WINDOW.west) * i) / 10;
      const lat = WINDOW.south + ((WINDOW.north - WINDOW.south) * i) / 10;
      corners.push(laea(lon, WINDOW.south), laea(lon, WINDOW.north), laea(WINDOW.west, lat), laea(WINDOW.east, lat));
    }
  const f = fit(corners, box);
  const at = (lon, lat) => f.at(frame.project(lon, lat));
  // Land far outside the frame is left out (a world file drawn whole would weigh megabytes); a camera that pulls back
  // still finds land a whole frame beyond each edge.
  const reach = { x0: box.x - box.width, x1: box.x + 2 * box.width, y0: box.y - box.height, y1: box.y + 2 * box.height };
  const ringPath = (ring, cull) => {
    if (!ring.every(([lon, lat]) => frame.seen(lon, lat))) return "";
    const pts = [];
    let [bx0, bx1, by0, by1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [lon, lat] of ring) {
      const [x, y] = at(lon, lat);
      const s = `${x.toFixed(1)} ${y.toFixed(1)}`;
      if (s !== pts[pts.length - 1]) pts.push(s);
      bx0 = Math.min(bx0, x);
      bx1 = Math.max(bx1, x);
      by0 = Math.min(by0, y);
      by1 = Math.max(by1, y);
    }
    if (cull && (bx1 < reach.x0 || bx0 > reach.x1 || by1 < reach.y0 || by0 > reach.y1)) return "";
    return `M ${pts.join(" L ")} Z`;
  };
  const pathOf = (geometry, cull = false) =>
    polygonsOf(geometry)
      .map((poly) => {
        const outer = ringPath(poly[0], cull);
        return outer ? [outer, ...poly.slice(1).map((r) => ringPath(r, false))].filter(Boolean).join(" ") : "";
      })
      .filter(Boolean)
      .join(" ");
  const off = rows.filter((r) => !known.has(r.key)).map((r) => r.key);
  // stress-t web map (Osaurus, 2026-11-11): told only to "fix the code", the 12B passed country names as keys three
  // times in a row; the refusal now gives the code each one takes.
  if (off.length) {
    const fixes = off.map((k) => {
      const hit = codeFor(k, features);
      return !hit ? null : hit.exact ? `${JSON.stringify(k)} → "${hit.code}"` : `${JSON.stringify(k)} → "${hit.code}" (closest: ${hit.closest} — a misspelling: say so in the standfirst)`;
    });
    throw new Error(
      `no shape for ${off.join(", ")}: the map holds ${known.size} places keyed by ISO alpha-3 (FRA, DEU…), or one country's regions by ISO 3166-2 (CH-ZH, PL-MZ), and key is that code, not the name${fixes.some(Boolean) ? `. Use: ${fixes.filter(Boolean).join(", ")} — iso3Of(names, here) from ./countries.mjs gives them` : ""}; or leave the row out and say so`,
    );
  }
  const cells = [];
  const land = [];
  for (const ft of features) {
    const r = byKey.get(ft.properties.iso);
    const d = pathOf(ft.geometry, !r);
    if (!r) {
      if (d) land.push({ d, key: ft.properties.iso });
      continue;
    }
    // The seat: the point of the largest ring farthest from its edges, on the projected outline.
    const rings = polygonsOf(ft.geometry)
      .map((p) => p[0])
      .filter((ring) => ring.every(([lon, lat]) => frame.seen(lon, lat)));
    const big = rings.reduce((a, b) => (Math.abs(ringArea(b)) > Math.abs(ringArea(a)) ? b : a), rings[0]);
    const xy = big.map(([lon, lat]) => at(lon, lat));
    const [sx, sy] = seatOf(xy);
    const seat = { x: sx, y: sy };
    const xs = xy.map((p) => p[0]);
    cells.push({ key: r.key, name: r.name, value: r.value, d, seat, size: Math.max(...xs) - Math.min(...xs) });
  }
  const dots = points.map((p) => {
    const [x, y] = at(p.lon, p.lat);
    return { x, y, key: p.key };
  });
  // A dot map's groups seat at the mean of their own dots (its marks are groups, not places).
  if (groups.length)
    for (const g of groups) {
      const mine = dots.filter((d) => d.key === g.key);
      cells.push({
        key: g.key,
        name: g.name,
        value: g.value,
        d: "",
        seat: mine.length ? { x: mine.reduce((s, d) => s + d.x, 0) / mine.length, y: mine.reduce((s, d) => s + d.y, 0) / mine.length } : { x: box.x, y: box.y },
        size: 0,
      });
    }
  return { cells, land, dots, box, cellSize: null };
}

export function layoutCells(variant, { rows, shapes, grid, points, box }) {
  if (variant === "cartogram-area-distortion-and-tile-cartogram" || variant === "hex-grid-spatial-binning-and-hex-cartogram")
    return layoutGrid(variant, { rows, grid, shapes, box });
  if (variant === "choropleth") return layoutShapes({ rows, shapes, box });
  if (variant === "dot-density") return layoutShapes({ rows: [], shapes, box, points, groups: rows });
  throw new Error(`no area layout for ${variant}`);
}

/** The bounding box, in frame px, of a set of cells' seats (a zoom's close-up frames it). */
export function seatsBox(cells, keys, pad = 40) {
  const s = cells.filter((c) => keys.includes(c.key)).map((c) => c.seat);
  if (!s.length) return null;
  const xs = s.map((p) => p.x);
  const ys = s.map((p) => p.y);
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, width: Math.max(...xs) - Math.min(...xs) + 2 * pad, height: Math.max(...ys) - Math.min(...ys) + 2 * pad };
}

const GRIDS = new Set(["cartogram-area-distortion-and-tile-cartogram", "hex-grid-spatial-binning-and-hex-cartogram"]);

/**
 * A shape map's frame at the map's own ratio, no taller than `height`: a world map laid in 900 × 600 filled 394 units
 * of the height, and the page, whose plot is as tall as the window allows, drew it in less than half its column
 * (sealed-cm-map-2024, 12B on Osaurus, 2026-11-28). A grid is designed for its frame and keeps it.
 */
export function fitFrame(variant, input, width = 900, height = 600) {
  if (GRIDS.has(variant)) return { width, height };
  const layout = layoutCells(variant, { ...input, box: { x: 0, y: 0, width, height } });
  const drawn = layout.cells.map((c) => c.d).filter(Boolean);
  const xy = (drawn.length ? drawn : layout.land.map((l) => l.d)).flatMap((d) => [...String(d).matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]));
  if (!xy.length) return { width, height };
  const span = (k) => Math.max(...xy.map((p) => p[k])) - Math.min(...xy.map((p) => p[k]));
  const used = span(1);
  // A map the height already bounds (a tall country) fills it; only a map the width bounds leaves height over.
  if (used / height >= span(0) / width) return { width, height };
  return { width, height: Math.min(height, Math.max(Math.round(width / 3), Math.ceil(used + 0.04 * width))) };
}

/**
 * The box a close-up frames: the places' seats padded by their own size, not a fixed share of the frame. A fixed 8 %
 * pad (72 px on a 900 px scrolly) was wider than a small country, so Albania alone stood ×1.3 (gx-choropleth, 2026-11-22).
 */
export function closeUpBox(cells, keys, margin = 16) {
  const mine = cells.filter((c) => keys.includes(c.key));
  if (!mine.length) return null;
  return seatsBox(mine, keys, Math.max(...mine.map((c) => (c.size ?? 0) / 2)) + margin);
}

/**
 * The scrolly close-up on a box: the prose card rests at 42–63 % of the stage, so the focus is framed in the band
 * below it (66–97 % of the view's height), never centred under the card (gx-hex-grid scrolly, mvg125).
 */
export function closeView({ box, W, H, band = [0.66, 0.97] }) {
  const k = Math.max(box.width / W, box.height / (H * (band[1] - band[0])), 0.12);
  const cy = box.y + box.height / 2;
  return { vx: box.x + box.width / 2 - (W * k) / 2, vy: cy - H * k * ((band[0] + band[1]) / 2), vw: W * k, vh: H * k };
}

/**
 * The scrolly whole-map view when a place is named: if the named box falls under the prose card (centred, 33–67 %
 * of the width, 40–65 % of the height), the camera pulls back just enough to seat it above the card (map top kept)
 * or below it (map bottom kept), whichever shrinks the map less (gx-hex-grid scrolly, mvg125: DEU under card 2).
 */
export function wholeView({ box, W, H, card = { x: [0.33, 0.67], y: [0.38, 0.67] }, subject = { x: 0, y: 0, width: W, height: H } }) {
  const whole = { vx: 0, vy: 0, vw: W, vh: H };
  if (!box) return whole;
  const under = box.x < card.x[1] * W && box.x + box.width > card.x[0] * W && box.y < card.y[1] * H && box.y + box.height > card.y[0] * H;
  if (!under) return whole;
  const above = Math.max(1, (box.y + box.height) / (card.y[0] * H));
  const below = Math.max(1, (H - box.y) / ((1 - card.y[1]) * H));
  const k = Math.min(above, below);
  const pulled = { vx: (W - W * k) / 2, vy: k === above ? 0 : H - H * k, vw: W * k, vh: H * k };
  // Or slide the map sideways at full size until the place sits beside the card (LatAm probe, plan U15: Argentina
  // down a tall continent pulled the camera back ×1.6 on every card). Taken when it keeps more of the subject at its
  // size than pulling back does: the share of the subject's width still in view against 1/k.
  if (box.width > card.x[0] * W) return pulled;
  const kept = (vx) => Math.max(0, Math.min(subject.x + subject.width, vx + W) - Math.max(subject.x, vx)) / (subject.width || 1);
  const slid = [box.x - card.x[1] * W, box.x + box.width - card.x[0] * W].sort((a, b) => kept(b) - kept(a))[0];
  return kept(slid) > 1 / k ? { vx: slid, vy: 0, vw: W, vh: H } : pulled;
}

/** The box, in frame units, the drawn cells cover (read from their paths): the subject a camera keeps in view. */
export function cellsBox(cells) {
  const xy = cells.flatMap((c) => [...String(c.d ?? "").matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]));
  if (!xy.length) return null;
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

/**
 * Whether a marked place is outlined along its own border rather than ringed at its seat: a place at least four
 * minimum rings wide reads by its border; a narrower one would vanish under an outline and keeps the ring. A ring 43px
 * across at France's seat covered the middle of a 67px country in one light class, and the reader saw a grey disc,
 * not France (sealed3 ob-europe-map, both students, 2026-11-27).
 * @param {number} size the place's drawn width, in the units of the ring radius
 * @param {number} minRing the smallest ring radius the frame draws, in the same units
 */
export function outlinesItself(size, minRing) {
  return size >= 4 * minRing;
}

/**
 * How far an outlined place reaches from its seat: the farthest edge of its drawn box. A name seated at a ring's
 * radius from an outlined Germany sat across its southern border, over the outline it was naming.
 * @param {{ d: string, seat: { x: number, y: number } }} c
 */
/**
 * How far a drawn shape reaches from its seat on each side, in frame units. A word set beside the shape clears THAT
 * side's edge: with only the largest reach, « AUS 90 % » sat 62 px past Australia's east coast because the seat is
 * east of the middle and the west reach is the long one (U18 region stills).
 */
export function extentOf(c) {
  const n = String(c.d).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (n.length < 2) return { left: 0, right: 0, up: 0, down: 0 };
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return { left: c.seat.x - Math.min(...xs), right: Math.max(...xs) - c.seat.x, up: c.seat.y - Math.min(...ys), down: Math.max(...ys) - c.seat.y };
}

export function reachOf(c) {
  const n = String(c.d).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (n.length < 2) return 0;
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return Math.max(c.seat.x - Math.min(...xs), Math.max(...xs) - c.seat.x, c.seat.y - Math.min(...ys), Math.max(...ys) - c.seat.y);
}
