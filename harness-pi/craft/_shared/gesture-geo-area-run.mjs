// The Node half every AREA-map gesture kit shares (choropleth, tile cartogram, hex cartogram, dot density): the beat
// read and guarded in the order the bar kits use, the geo adapter built on its rows, and the claim read from
// STORYBOARD.md. Each kit's render-beat.mjs is a thin file that calls these with its variant and its format's
// scheduler. A refusal prints `REFUSED — <field>: <fix>`; with SPLASH_GESTURE_REPAIR=1 each gesture refusal's fix is
// applied instead (`REPAIRED gestures: …`) and the list staged again. Nothing here refuses the data's SHAPE: a place
// with no value is drawn as no data, long names wrap, any count of places is laid out.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createGeo } from "./gesture-family-geo.mjs";
import { areaWeightedMean } from "./country-areas.mjs";
export { areaWeightedMean };
import { gridCodes } from "./gesture-geo-area-shapes.mjs";
import { rowsOnMap } from "./world-codes.mjs";
import { GestureRefusal } from "./gesture-core.mjs";
import { applyStoryboard, assertHeadlineNumbersDrawn, assertNumbers, errorText, fixHint, importBeat, rowFacts, runCheck } from "./guards.mjs";

export const AREA_VARIANTS = ["choropleth", "cartogram-area-distortion-and-tile-cartogram", "hex-grid-spatial-binning-and-hex-cartogram", "dot-density"];

const REQUIRED = ["eyebrow", "gestures", "unit", "format", "title", "limits", "reading", "source", "alt", "check"];

/** The STORYBOARD.md front matter, field by field. */
export function storyFront(here) {
  const file = join(here, "..", "..", "STORYBOARD.md");
  const text = existsSync(file) ? readFileSync(file, "utf8").split("---")[1] ?? "" : "";
  return (key) => text.match(new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1]?.replace(/\\"/g, '"');
}

/** A refusal as the 12B reads it: the field, what is wrong, and a value that works. */
export function refusalText(error) {
  if (!(error instanceof GestureRefusal)) return errorText(error);
  return `${error.message}${fixHint(error)}`;
}

/** Runs a kit body, printing REFUSED and exiting 1 on any refusal. */
export async function refusingGeo(body) {
  try {
    await body();
  } catch (error) {
    console.log(`REFUSED — ${refusalText(error)}`);
    process.exit(1);
  }
}

/**
 * The beat read and guarded: rows (one per place; a dot map's rows are counted from its points), the drawn values,
 * check(), the title's figures, then the geo adapter and the claim.
 */
export async function readGeoBeat(here, variant) {
  const beat = await importBeat(here);
  applyStoryboard(beat, here, variant === "choropleth" || variant === "dot-density" ? {} : {});
  const missing = REQUIRED.filter((k) => beat[k] === undefined);
  if (variant === "dot-density" ? beat.points === undefined : beat.rows === undefined) missing.unshift(variant === "dot-density" ? "points" : "rows");
  if (missing.length) throw new Error(`beat.mjs is missing ${missing.join(", ")}: give each as a field of the default export (export default { …, ${missing[0]}: … }), not as a separate export (see CONTRACT.md)`);
  for (const fn of ["format", "check"]) if (typeof beat[fn] !== "function") throw new Error(`beat.mjs: ${fn} must be a function (see CONTRACT.md)`);
  if (!Array.isArray(beat.gestures)) throw new Error("beat.mjs: gestures must be an array of { do, mark | marks, …, note } (see CONTRACT.md)");

  let rows;
  let points;
  if (variant === "dot-density") {
    if (!Array.isArray(beat.points) || !beat.points.length) throw new Error("points must be one { lon, lat, group } per dot (see CONTRACT.md)");
    const bad = beat.points.filter((p) => !Number.isFinite(p.lon) || !Number.isFinite(p.lat) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180);
    if (bad.length) throw new Error(`${bad.length} points have no usable lon/lat (e.g. ${JSON.stringify(bad[0])}): Number() the coordinate columns, and leave out rows with none (say so in limits)`);
    const counts = new Map();
    for (const p of beat.points) counts.set(String(p.group), (counts.get(String(p.group)) ?? 0) + 1);
    const names = beat.groupNames ?? {};
    rows = [...counts].map(([key, n]) => ({ key, name: String(names[key] ?? key), value: n })).sort((a, b) => b.value - a.value);
    points = beat.points.map((p) => ({ lon: p.lon, lat: p.lat, key: String(p.group) }));
  } else {
    if (!Array.isArray(beat.rows) || !beat.rows.length) throw new Error("rows must be one { key, name, value } per place (see CONTRACT.md)");
    rows = beat.rows.map((r) => ({ key: String(r.key ?? r.iso ?? r.code ?? ""), name: String(r.name ?? r.key), value: r.value === null || r.value === undefined || r.value === "" ? null : Number(r.value) }));
    // sealed2-fr-europe-lowest (12B, 2026-11-24): a beat that passes every country of data.json is told nothing wrong
    // about the ones the map holds; the others are drawn nowhere and named in the render's output.
    const drawable = new Set(variant === "choropleth" ? (readShapes(here)?.features ?? []).map((f) => f.properties?.iso) : gridCodes(variant, beat.grid));
    const { kept, outside } = rowsOnMap(rows, drawable);
    if (outside.length && kept.length) {
      rows = kept;
      console.log(`left out ${outside.length} rows the map does not hold (it draws ${drawable.size} places in its window): ${outside.slice(0, 12).map((r) => r.name).join(", ")}${outside.length > 12 ? "…" : ""}`);
    }
    if (variant !== "choropleth") {
      const codes = new Set(gridCodes(variant, beat.grid));
      const off = rows.filter((r) => !codes.has(r.key)).map((r) => r.key);
      if (off.length) throw new Error(`the grid has no cell for ${off.join(", ")}; it places ${[...codes].join(" ")}: leave those rows out (and say so in limits), or give grid`);
    }
  }
  assertNumbers(rows.filter((r) => r.value !== null).map((r) => [r.key, r.value]));
  runCheck(beat);
  const values = rows.filter((r) => r.value !== null).map((r) => r.value);
  const titles = [beat.title].flat();
  const breaks = beat.breaks ?? undefined;
  const geo = createGeo({ variant, rows, breaks });
  // Shares in % are the map's own readings, and so is their mean (what pull-back states).
  const percent = typeof beat.format === "function" && /%/.test(String(beat.format(50)));
  const mean = values.reduce((t, v) => t + v, 0) / (values.length || 1);
  // Counted by territory rather than by place (a cartogram's "au kilomètre carré"): the same values, weighted by area.
  const byArea = variant === "dot-density" ? null : areaWeightedMean(rows.filter((r) => r.value !== null));
  const readings = [...values, ...geo.breaks, rows.length, values.length, mean, ...(byArea === null ? [] : [byArea])];
  const what = variant === "dot-density" ? "groups" : "places";
  assertHeadlineNumbersDrawn(titles[0], readings, what, undefined, { percent });
  // The alt is read aloud in the title's place: it may not state a figure the title could not (TUNE.md H3).
  for (const alt of [beat.alt].flat().filter((a) => typeof a === "string")) assertHeadlineNumbersDrawn(alt, readings, what, undefined, { percent, field: "alt", counts: true });

  const front = storyFront(here);
  const claim = {
    takeaway: front("takeaway") ?? titles[0],
    subject: front("subject"),
    comparison: front("comparison"),
    entity: front("claimEntity"),
    versus: front("claimVersus"),
    facts: rowFacts(here),
    unit: beat.unit,
  };
  return { beat, rows, points, geo, claim, titles, limits: [beat.limits].flat(), reading: [beat.reading].flat() };
}


/** The frozen country shapes beside the beat (choropleth, dot map), or none. */
export function readShapes(here) {
  const file = join(here, "shapes.geojson");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

export const REPAIR = () => process.env.SPLASH_GESTURE_REPAIR === "1";

/**
 * A zoom prints its factor (no-let-camera-magnification), and the factor it prints is the one the camera takes: the
 * close-up's width against the whole map's. A note stating another factor (outside 15 %) is refused with the measured
 * one written in. `factorOf(gesture)` returns the camera's factor for that zoom.
 */
const MIN_ZOOM = 1.5;

export function assertZoomFactors(valid, factorOf) {
  valid.forEach((g, i) => {
    if (g.do !== "zoom") return;
    const factor = factorOf(g);
    // gx-choropleth scrolly (2026-11-22): places spread past the close-up's frame leave the camera at ×1, and printing
    // "×1" made a zoom that shows nothing closer. The marks change: the longest first run the camera does magnify.
    if (factor < MIN_ZOOM && (g.marks ?? []).length > 1) {
      const fits = g.marks.map((_, n) => g.marks.slice(0, g.marks.length - n)).find((m) => factorOf({ ...g, marks: m }) >= MIN_ZOOM);
      throw new GestureRefusal(`gestures[${i}].marks`, `these places spread so far the close-up stands only ×${Math.round(factor * 10) / 10} closer than the whole map, so the zoom shows nothing closer; zoom on fewer, neighbouring places${fits ? `: ${JSON.stringify(fits)}` : ""}`, fits ? { set: { index: i, field: "marks", value: fits } } : undefined);
    }
    const said = String(g.note ?? "").match(/[×x]\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?[×x]/);
    const n = said ? Number((said[1] ?? said[2]).replace(",", ".")) : NaN;
    if (Number.isFinite(n) && Math.abs(n - factor) <= factor * 0.15) return;
    const value = `×${factor >= 10 ? Math.round(factor) : Math.round(factor * 10) / 10}`;
    throw new GestureRefusal(`gestures[${i}].note`, `the zoom's camera stands ${value} closer than the whole map: print that factor (no-let-camera-magnification)`, {
      set: { index: i, field: "note", value: said ? String(g.note).replace(said[0], value) : value },
    });
  });
}
