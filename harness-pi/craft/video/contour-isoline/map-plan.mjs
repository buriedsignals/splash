// THE CONTOUR VIDEO AS A MAP PLAN — the live MapTiler map under the overlay (owner, 2026-09-15: « comme dans scrolly »).
//
// The field is still the static beat's, measured in Bun on its frozen shapes (6 km grid, LAEA). What moves here is how
// it is drawn: the study land a MapTiler Countries fill beneath the basemap's water, the land outside the measurement
// the basemap's own land (the key's « hors mesure »), the isolines GeoJSON line layers unprojected to lon/lat, their
// numbers symbol layers at their seats, the farthest point a circle and a symbol layer. Every paint is data-constant
// and bound to a frame field (`scene.mjs`, `mapStateAt`).
//
// THE SWEEP is a MapLibre `canvas` source, not a plan layer: the field resampled in Bun onto a Web Mercator grid
// (`sweepOf`), thresholded per frame in the composition, its texture uploaded once per frame (`DirectedContourVideo`).
// It is mounted between the study land and the land outside, so Russia's edge stays the Countries border.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { maptilerFace } from "#shared/map-beat/glyphs.mjs";
import { cameraFields, lonLatOf, mercatorOf, viewOf } from "#shared/map-beat/scrolly.mjs";
import { ISO3_TO_ISO2 } from "#shared/map-beat/iso-codes.mjs";
import { laea } from "./contour-field.mjs";
import { lonLatOfFrame, unlaea } from "./subject.mjs";
import { EUROPE_WINDOW } from "./geo-frame.mjs";
import { isSubdivision } from "./places.mjs";

/** The stage the cameras were authored for before this beat drew at three sizes — kept as the DEFAULT of
 *  `camerasOf` so landscape is bit-for-bit what it was, and as what `map-plan.test.ts` projects against. */
export const REFERENCE = Object.freeze({ width: 1920, height: 1080 });
export const LAYER = "administrative";
export const LEVEL = "level";
export const ISO = "iso_a2";
const KEY = "__MAPTILER" + "_KEY__";
const countries = { type: "vector", url: `https://api.maptiler.com/tiles/countries/tiles.json?key=${KEY}` };
/** Malta has no level-0 polygon below tile zoom 4 (the choropleth pilot's measurement): painted from its level-1 units. */
const SMALL_BELOW_Z4 = ["MT"];
/** The layer the sweep is mounted beneath: the land outside the measurement. */
export const SWEEP_BENEATH = "outside";
/** Stage pixels per sweep texel at the whole-map camera — about the 6 km cell there, as the SVG canvas was. */
export const SWEEP_PX = 2;
/** A seat in the open Atlantic: the colour of its cell is what « the sea » is. */
export const ATLANTIC = Object.freeze([-30, 45]);
/** The ladder's inner rung: the Bay of Biscay, open water INSIDE the plate's own bounds (-25..42, 34..68).
 *  `ATLANTIC` is west of them, so a width-fitted frame leaves it off the stage — measured at 1080x1920,
 *  x = -8 — and a clamped read would classify the whole map against whatever sits in column 0. */
export const BISCAY = Object.freeze([-5, 45.5]);
/** The side of the sea-probe grid over a measuring window outside Europe. */
const SEA_GRID = 5;
/** Whether a measuring window is the worked example's Europe (`subject.mjs`, WINDOW). */
const opensOnEurope = (w) => w.west === -25 && w.east === 45 && w.south === 34 && w.north === 72;
const roundAll = (c) => (typeof c[0] === "number" ? [Math.round(c[0] * 1e3) / 1e3, Math.round(c[1] * 1e3) / 1e3] : c.map(roundAll));

/** ISO 3166-1 alpha-2, the join key MapTiler Countries carries. Zone kit: the shared canonical table
 *  (`#shared/map-beat/iso-codes.mjs`), not the proof's 41-country copy. */
const ISO2 = ISO3_TO_ISO2;
export const iso2Of = (iso) => {
  // A province or state joins on its country's code (the outside layer); its own fill is drawn from its shape.
  if (isSubdivision(iso)) return String(iso).slice(0, 2);
  if (!ISO2[iso]) throw new Error(`no ISO A2 code recorded for ${iso} — the live map joins MapTiler Countries on it`);
  return ISO2[iso];
};

const worldX = (lon) => (lon + 180) / 360;
const worldY = (lat) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const latOfWorldY = (y) => (2 * Math.atan(Math.exp((1 - 2 * y) * Math.PI)) * 180) / Math.PI - 90;

/** THE WHOLE-MAP CAMERA: the static plate's bounds fitted into its frame, that frame fitted "meet" into the stage (the
 *  choropleth pilot's rule, on the same bounds and frame). The camera never moves.
 *
 *  THE STAGE IS AN ARGUMENT, and it is the whole of this beat's answer to a frame that is not 16:9. Fitted "meet",
 *  every one of Europe reaches the reader at every size — which is the claim (« la moitié de l'Europe »): a slice fit
 *  would fill a portrait frame by cutting Iceland, Portugal and the Russian edge out of the picture that counts them.
 *  Fitting 1080 × 1920 gives the same map 76 % of its landscape size across the FULL width, with the spare height
 *  above and below it open sea — which is where the credit, the key and the curve are then seated. */
/**
 * @param {{ width: number, height: number }} [stage]  The frame the map is MOUNTED on — always the whole frame.
 * @param {{ width: number, height: number } | null} [mapBand]  The ground the plate is FITTED into when the frame
 *   stacks a band of the direction's ground under the map (`build.mjs`, `bandFor`). Absent: the whole frame.
 */
const STATIC_PLATE = Object.freeze({ bounds: EUROPE_WINDOW, frame: { width: 1000, height: 760 } });
export function camerasOf(stage = REFERENCE, mapBand = null, window = null) {
  // Zone kit: the static plate's bounds and frame (proof/static-contour-europe-distance/plate/creme/geometry.json);
  // a study outside Europe is framed on its own measuring window, in the same 1000x760 plate.
  const { frame } = STATIC_PLATE;
  const bounds = window && !opensOnEurope(window) ? [[window.west, window.south], [window.east, window.north]] : STATIC_PLATE.bounds;
  const [[west, south], [east, north]] = bounds;
  const frameWorldPx = Math.min(frame.width / (worldX(east) - worldX(west)), frame.height / (worldY(south) - worldY(north)));
  /** The ground the plate is fitted into — the whole frame, or the band the stacked square frame leaves it. */
  const fit = mapBand ?? stage;
  const zoom = Math.log2((frameWorldPx * Math.min(fit.width / frame.width, fit.height / frame.height)) / 512);
  const center = [(west + east) / 2, latOfWorldY((worldY(south) + worldY(north)) / 2)];
  /**
   * THE PLATE IS CENTRED IN THE BAND IT WAS FITTED INTO, NOT IN THE FRAME. MapLibre draws the camera's centre at the
   * middle of the VIEWPORT, and the viewport stays the whole frame — the map is mounted on it and `measure.mjs` takes
   * a picture of it. Fitted into a shorter band and left centred, the plate would be cut in half by the ground band:
   * half of what the fit just bought would be drawn under it. So the camera moves SOUTH by half the band's height, in
   * the world units of its own zoom, which moves the ground NORTH on the frame by the same amount.
   */
  const spare = stage.height - fit.height;
  const raised = spare <= 0 ? center : [center[0], latOfWorldY(worldY(center[1]) + spare / 2 / (512 * 2 ** zoom))];
  return { whole: cameraFields({ center: raised, zoom }), bounds };
}

/** Where MapLibre draws [lon, lat] at a camera with no pitch, bearing or padding — checked against the measured map. */
export function projectorOf(camera, stage) {
  const worldPx = 512 * 2 ** camera.camZoom;
  return (lonLat) => {
    const [x, y] = mercatorOf(lonLat);
    return [stage.width / 2 + (x - camera.camX) * worldPx, stage.height / 2 + (y - camera.camY) * worldPx];
  };
}

/** Kilometres per stage pixel at a latitude, at a camera. */
export const kmPerPxAt = (camera, lat) => (40075.017 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** camera.camZoom);

/** The field's polylines, in frame units (`M x yL x y…`), as [lon, lat] lines. */
export const lonLatLinesOf = (field, d) =>
  d
    .split("M")
    .filter(Boolean)
    .map((part) => part.split("L").map((q) => lonLatOfFrame(field, q.split(" ").map(Number))));

/**
 * THE SWEEP'S RASTER ON A WEB MERCATOR GRID. The field's bytes (`1 + distance / stepKm` over the study land, 0
 * elsewhere) are in LAEA cells; a canvas source is stretched between four corners in Mercator, so every texel's centre
 * is taken back to LAEA and reads its cell (nearest). The grid covers the study land's extent, `SWEEP_PX` stage
 * pixels a texel at `camera`.
 */
export function sweepOf(subject, camera) {
  const { field, bytes } = subject;
  const { x0, y0, cell, centre } = field.projection;
  const { cols: W, rows: H, stepKm } = field.raster;
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (let gy = 0; gy < H; gy++)
    for (let gx = 0; gx < W; gx++) {
      if (!bytes[gy * W + gx]) continue;
      const [lon, lat] = unlaea([x0 + (gx + 0.5) * cell, y0 + (gy + 0.5) * cell], centre);
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  const pad = 0.2;
  const [mx0, my0] = mercatorOf([west - pad, north + pad]);
  const [mx1, my1] = mercatorOf([east + pad, south - pad]);
  const step = SWEEP_PX / (512 * 2 ** camera.camZoom);
  const cols = Math.ceil((mx1 - mx0) / step);
  const rows = Math.ceil((my1 - my0) / step);
  const out = new Uint8Array(cols * rows);
  const lons = Float64Array.from({ length: cols }, (_, i) => lonLatOf([mx0 + (i + 0.5) * step, 0.5])[0]);
  for (let j = 0; j < rows; j++) {
    const lat = lonLatOf([0.5, my0 + (j + 0.5) * step])[1];
    for (let i = 0; i < cols; i++) {
      const [lx, ly] = laea([lons[i], lat], centre);
      const gx = Math.floor((lx - x0) / cell);
      const gy = Math.floor((ly - y0) / cell);
      if (gx >= 0 && gy >= 0 && gx < W && gy < H) out[j * cols + i] = bytes[gy * W + gx];
    }
  }
  const lonAt = (mx) => lonLatOf([mx, 0.5])[0];
  const latAt = (my) => lonLatOf([0.5, my])[1];
  const [xa, xb, ya, yb] = [lonAt(mx0), lonAt(mx0 + cols * step), latAt(my0), latAt(my0 + rows * step)];
  return {
    cols,
    rows,
    stepKm,
    /** Top-left, top-right, bottom-right, bottom-left — the canvas source's order. */
    coordinates: [
      [xa, ya],
      [xb, ya],
      [xb, yb],
      [xa, yb],
    ],
    bytes: Buffer.from(out).toString("base64"),
  };
}

const faceOf = (r) => maptilerFace({ ...r, fontWeight: Number(r.fontWeight) === 600 ? 700 : r.fontWeight });
const trackingEm = (r) => Number(r.letterSpacing ?? 0) / Number(r.fontSize);
const lines = (coordinates) => ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates } }] });
const point = (seat, properties = {}) => ({ type: "FeatureCollection", features: [{ type: "Feature", properties, geometry: { type: "Point", coordinates: seat } }] });
const r5 = (v) => Math.round(v * 1e5) / 1e5;

/**
 * THE PLAN THE MAP IS MEASURED ON: the land, the lines and the farthest point. The lines' numbers are placed from the
 * measurement and added by `withNumbers`, so they are not part of it.
 *
 * @param {{ subject: any, study: string[], colours: any, strokes: { line: number, median: number, dot: number },
 *   registers: { value: any }, cameras: { whole: any }, summit: { seat: [number, number], text: string } }} input
 */
export function mapPlanFor({ subject, study, colours, strokes, registers, cameras, summit, stage = REFERENCE }) {
  const { field, MEDIAN } = subject;
  const codes = [...new Set(study.map(iso2Of))];
  const small = codes.filter((c) => SMALL_BELOW_Z4.includes(c));
  const byCode = (list) => ["match", ["get", ISO], list, true, false];
  // Provinces or states: the study land and its country's other subdivisions are drawn from their own shapes
  // (MapTiler's boundaries carry no subdivision code); the rest of the world stays MapTiler's.
  const regional = study.some(isSubdivision);
  const inStudy = new Set(study);
  const shapesOf = (features) => ({ type: "FeatureCollection", features: features.map((f) => ({ type: "Feature", properties: {}, geometry: { type: f.geometry.type, coordinates: roundAll(f.geometry.coordinates) } })) });
  const regionShapes = regional ? (subject.shapes ?? []).filter((f) => isSubdivision(f.properties.iso) && codes.includes(String(f.properties.iso).slice(0, 2))) : [];
  const land = [
    regional
      ? { id: "study", type: "fill", beneath: "water", data: shapesOf(regionShapes.filter((f) => inStudy.has(f.properties.iso))), paint: { "fill-color": colours.land } }
      : { id: "study", type: "fill", beneath: "water", source: countries, sourceLayer: LAYER, filter: ["all", ["==", ["get", LEVEL], 0], byCode(codes)], paint: { "fill-color": colours.land } },
    ...(regional && regionShapes.some((f) => !inStudy.has(f.properties.iso))
      ? [{ id: "outside-regions", type: "fill", beneath: "water", data: shapesOf(regionShapes.filter((f) => !inStudy.has(f.properties.iso))), paint: { "fill-color": colours.outside } }]
      : []),
    ...(small.length
      ? [{ id: "study-small", type: "fill", beneath: "water", source: countries, sourceLayer: LAYER, maxzoom: 4, filter: ["all", ["==", ["get", LEVEL], 1], byCode(small)], paint: { "fill-color": colours.land } }]
      : []),
    // THE LAND OUTSIDE THE MEASUREMENT, over the sweep: the basemap's own land colour, so Russia reads « hors mesure »
    // and the sweep's cells stop at the Countries border.
    { id: SWEEP_BENEATH, type: "fill", beneath: "water", source: countries, sourceLayer: LAYER, filter: ["all", ["==", ["get", LEVEL], 0], ["!", byCode(codes)]], paint: { "fill-color": colours.outside } },
  ];
  const isolines = field.lines.map(({ level, d }) => ({
    id: `line-${level}`,
    type: "line",
    data: lines(lonLatLinesOf(field, d).map((l) => l.map(([lon, lat]) => [r5(lon), r5(lat)]))),
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": colours.lines[level], "line-width": level === MEDIAN ? strokes.median : strokes.line, "line-opacity": 0 },
    bindings: { "line-opacity": { $state: `line${level}` } },
  }));
  const { value } = registers;
  const farthest = [
    {
      id: "summit-ring",
      type: "circle",
      data: point(summit.seat),
      paint: { "circle-radius": 2.2 * strokes.dot, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": colours.text.median, "circle-stroke-width": strokes.line, "circle-stroke-opacity": 0 },
      bindings: { "circle-stroke-opacity": { $state: "summit" } },
    },
    {
      id: "summit-dot",
      type: "circle",
      data: point(summit.seat),
      paint: { "circle-radius": strokes.dot, "circle-color": colours.text.median, "circle-stroke-color": colours.land, "circle-stroke-width": strokes.line, "circle-opacity": 0, "circle-stroke-opacity": 0 },
      bindings: { "circle-opacity": { $state: "summit" }, "circle-stroke-opacity": { $state: "summit" } },
    },
    {
      id: "summit-number",
      type: "symbol",
      data: point(summit.seat, { text: summit.text }),
      layout: {
        "text-field": ["get", "text"],
        "text-font": [faceOf(value)],
        "text-size": value.fontSize,
        "text-letter-spacing": trackingEm(value),
        // WHICH SIDE OF THE POINT THE NUMBER STANDS ON. At 1920x1080 the farthest point has the whole east of the
        // frame to its right; at 1080x1920 it sits against the right margin and the number ran off the frame — a
        // MapLibre symbol, so no overlay counter could see it. The caller decides the side from the projected seat.
        "text-anchor": summit.side === "left" ? "right" : "left",
        "text-offset": [((summit.side === "left" ? -1 : 1) * summit.offset) / value.fontSize, 0],
        "text-max-width": 100,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": colours.text.median, "text-halo-color": colours.land, "text-halo-width": summit.halo / 2, "text-opacity": 0 },
      bindings: { "text-opacity": { $state: "summit" } },
    },
  ];
  return {
    styleUrl: `https://api.maptiler.com/maps/dataviz/style.json?key=${KEY}`,
    styleName: "dataviz",
    projection: "mercator",
    tints: { water: colours.ground, land: colours.outside },
    // THE STAGE THE CAMERA WAS AUTHORED FOR, which is the stage this run draws at — not 1920 x 1080. A consumer that
    // re-fits a plan to its own stage (`zoomShiftFor`) shifts the zoom by the ratio to these numbers, so a portrait
    // plan that declared the landscape frame would hand it a ratio it never had.
    referenceWidth: stage.width,
    referenceHeight: stage.height,
    degreesPerPixel: 1,
    camera: { view: viewOf(cameras.whole) },
    layers: [...land, ...isolines, ...farthest],
  };
}

/** The lines' numbers, one symbol layer per level (a data-constant opacity each), at the seats `build.mjs` chose on the
 *  measured map, under the farthest point's mark. */
export function withNumbers(plan, { labels, colours, axis }) {
  const numbers = Object.entries(labels).map(([level, label]) => ({
    id: `number-${level}`,
    type: "symbol",
    data: point(label.seat, { text: label.text }),
    layout: {
      "text-field": ["get", "text"],
      "text-font": [faceOf(axis)],
      "text-size": axis.fontSize,
      "text-letter-spacing": trackingEm(axis),
      "text-anchor": "center",
      "text-max-width": 100,
      "text-allow-overlap": true,
      "text-ignore-placement": true,
    },
    paint: { "text-color": label.ink, "text-halo-color": colours.land, "text-halo-width": label.halo / 2, "text-opacity": 0 },
    bindings: { "text-opacity": { $state: `label${level}` } },
  }));
  const at = plan.layers.findIndex((l) => l.id === "summit-ring");
  return { ...plan, layers: [...plan.layers.slice(0, at), ...numbers, ...plan.layers.slice(at)] };
}

/** The seats `measure.mjs` projects on the real map: the Atlantic (what the sea is), the farthest point, and a vertex of
 *  the innermost and the outermost line — what `projectorOf` is checked against. */
export function mapSeatsOf(subject) {
  const { field } = subject;
  const first = (level) => lonLatLinesOf(field, field.lines.find((l) => l.level === level).d)[0][0];
  // Zone kit: the innermost and the outermost line the story draws (the proof's 100 and 500 km).
  const levels = field.lines.map((l) => l.level);
  // Outside Europe the Atlantic and Biscay seats say nothing: a SEA_GRID × SEA_GRID grid over the study's own window,
  // its seats on water read as the sea (a seat on land reads the land tint and is passed over).
  const w = subject.window;
  const grid = w && !opensOnEurope(w)
    ? Object.fromEntries(Array.from({ length: SEA_GRID * SEA_GRID }, (_, i) => [`sea-grid-${i}`, [w.west + ((i % SEA_GRID) + 0.5) * ((w.east - w.west) / SEA_GRID), w.south + (Math.floor(i / SEA_GRID) + 0.5) * ((w.north - w.south) / SEA_GRID)]]))
    : {};
  return { atlantic: ATLANTIC, biscay: [...BISCAY], ...grid, summit: lonLatOfFrame(field, field.summit), line100: first(Math.min(...levels)), line500: first(Math.max(...levels)) };
}
