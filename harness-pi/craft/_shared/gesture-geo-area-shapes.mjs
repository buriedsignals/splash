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
// Everything is pure: the caller (render-beat, Node) reads shapes.geojson and passes it in. Browser-safe.

import { codeFor } from "./country-names.mjs";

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

const cellsOfGrid = (grid, sep) => {
  const out = [];
  grid.forEach((line, row) =>
    line.trim().split(/\s+/).forEach((code, col) => {
      if (code !== sep) out.push({ code, row, col });
    }),
  );
  return out;
};

/** The grid codes a variant can place (a story outside them cannot use the grid). */
export const gridCodes = (variant, grid) =>
  cellsOfGrid(grid ?? (variant === "hex-grid-spatial-binning-and-hex-cartogram" ? HEX_GRID : TILE_GRID), variant === "hex-grid-spatial-binning-and-hex-cartogram" ? "." : "..").map((c) => c.code);

function fit(points, box, pad = 0) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((box.width - 2 * pad) / (x1 - x0 || 1), (box.height - 2 * pad) / (y1 - y0 || 1));
  const ox = box.x + (box.width - (x1 - x0) * k) / 2 - x0 * k;
  const oy = box.y + (box.height - (y1 - y0) * k) / 2 - y0 * k;
  return { k, at: ([x, y]) => [ox + x * k, oy + y * k], width: (x1 - x0) * k, height: (y1 - y0) * k };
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
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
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
function layoutGrid(variant, { rows, grid, box }) {
  const hex = variant === "hex-grid-spatial-binning-and-hex-cartogram";
  const all = cellsOfGrid(grid ?? (hex ? HEX_GRID : TILE_GRID), hex ? "." : "..");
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
  const corners = [];
  for (let i = 0; i <= 10; i++) {
    const lon = WINDOW.west + ((WINDOW.east - WINDOW.west) * i) / 10;
    const lat = WINDOW.south + ((WINDOW.north - WINDOW.south) * i) / 10;
    corners.push(laea(lon, WINDOW.south), laea(lon, WINDOW.north), laea(WINDOW.west, lat), laea(WINDOW.east, lat));
  }
  const f = fit(corners, box);
  const pathOf = (geometry) =>
    polygonsOf(geometry)
      .map((poly) => poly.map((ring) => `M ${ring.map(([lon, lat]) => f.at(laea(lon, lat)).map((v) => v.toFixed(1)).join(" ")).join(" L ")} Z`).join(" "))
      .join(" ");
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const features = (shapes?.features ?? []).filter((ft) => ft.properties?.iso && ft.properties.iso !== "-99");
  const known = new Set(features.map((ft) => ft.properties.iso));
  const off = rows.filter((r) => !known.has(r.key)).map((r) => r.key);
  // stress-t web map (Osaurus, 2026-11-11): told only to "fix the code", the 12B passed country names as keys three
  // times in a row; the refusal now gives the code each one takes.
  if (off.length) {
    const fixes = off.map((k) => {
      const hit = codeFor(k, features);
      return !hit ? null : hit.exact ? `${JSON.stringify(k)} → "${hit.code}"` : `${JSON.stringify(k)} → "${hit.code}" (closest: ${hit.closest} — a misspelling: say so in the standfirst)`;
    });
    throw new Error(
      `no shape for ${off.join(", ")}: the map holds ${known.size} countries keyed by ISO alpha-3 (FRA, DEU…), and key is that code, not the name${fixes.some(Boolean) ? `. Use: ${fixes.filter(Boolean).join(", ")} — iso3Of(names, here) from ./countries.mjs gives them` : ""}; or leave the row out and say so`,
    );
  }
  const cells = [];
  const land = [];
  for (const ft of features) {
    const d = pathOf(ft.geometry);
    const r = byKey.get(ft.properties.iso);
    if (!r) {
      land.push({ d, key: ft.properties.iso });
      continue;
    }
    // The seat: the point of the largest ring farthest from its edges, on the projected outline.
    const rings = polygonsOf(ft.geometry).map((p) => p[0]);
    const big = rings.reduce((a, b) => (Math.abs(ringArea(b)) > Math.abs(ringArea(a)) ? b : a), rings[0]);
    const xy = big.map(([lon, lat]) => f.at(laea(lon, lat)));
    const [sx, sy] = seatOf(xy);
    const seat = { x: sx, y: sy };
    const xs = xy.map((p) => p[0]);
    cells.push({ key: r.key, name: r.name, value: r.value, d, seat, size: Math.max(...xs) - Math.min(...xs) });
  }
  const dots = points.map((p) => {
    const [x, y] = f.at(laea(p.lon, p.lat));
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
    return layoutGrid(variant, { rows, grid, box });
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
export function wholeView({ box, W, H, card = { x: [0.33, 0.67], y: [0.38, 0.67] } }) {
  const whole = { vx: 0, vy: 0, vw: W, vh: H };
  if (!box) return whole;
  const under = box.x < card.x[1] * W && box.x + box.width > card.x[0] * W && box.y < card.y[1] * H && box.y + box.height > card.y[0] * H;
  if (!under) return whole;
  const above = Math.max(1, (box.y + box.height) / (card.y[0] * H));
  const below = Math.max(1, (H - box.y) / ((1 - card.y[1]) * H));
  const k = Math.min(above, below);
  return { vx: (W - W * k) / 2, vy: k === above ? 0 : H - H * k, vw: W * k, vh: H * k };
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
export function reachOf(c) {
  const n = String(c.d).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (n.length < 2) return 0;
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return Math.max(c.seat.x - Math.min(...xs), Math.max(...xs) - c.seat.x, c.seat.y - Math.min(...ys), Math.max(...ys) - c.seat.y);
}
