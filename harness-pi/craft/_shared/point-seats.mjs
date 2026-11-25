// Where a circle sits. data.json names a point's place by coordinates (lon and lat columns) or by an ISO alpha-3 code;
// a code seats the circle on its country's largest outline in the kit's shapes.geojson. sealed2-fr-europe-lowest run 12
// (Qwen3.5-9B, 2026-11-25): a table of countries by code had no coordinates, and the kit refused its shape.

import { seatOf } from "./gesture-geo-area-shapes.mjs";

const ringArea = (ring) => Math.abs(ring.reduce((a, [x, y], i) => {
  const [nx, ny] = ring[(i + 1) % ring.length];
  return a + x * ny - nx * y;
}, 0)) / 2;

// Outlines Natural Earth gives no ISO code ("-99"), by name: the codes a table writes for them.
const NO_ISO = { Kosovo: ["XKX", "OWID_KOS"] };

/** Each outline's seat, by its ISO code: the pole of its largest outer ring, in degrees. */
function codeSeats(geo) {
  const seats = new Map();
  for (const f of geo?.features ?? []) {
    const iso = f.properties?.iso;
    const g = f.geometry;
    if (!iso || !g) continue;
    const polygons = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    const outer = polygons.map((p) => p[0]).filter((r) => r?.length > 2).sort((a, b) => ringArea(b) - ringArea(a))[0];
    if (!outer) continue;
    const codes = String(iso) === "-99" ? NO_ISO[f.properties?.name] ?? [] : [String(iso)];
    for (const code of codes) seats.set(code, seatOf(outer));
  }
  return seats;
}

/**
 * How each row of data.json is placed: { column, at(row) → [lon, lat] | null }. The beat's lon and lat are used when
 * both name columns; otherwise its key, or the column whose values are most often codes the map holds. A row whose
 * code the map has no outline for (an aggregate, an empty cell, a country off the map) is placed nowhere.
 */
export function pointSeats(table, beat, geo) {
  const columns = (table.columns ?? []).map((c) => c.name);
  const lon = columns.indexOf(beat.lon);
  const lat = columns.indexOf(beat.lat);
  const num = (raw) => (typeof raw === "number" ? raw : Number(String(raw).replace(/\s/g, "").replace(",", ".")));
  if (lon >= 0 && lat >= 0) return { column: null, at: (r) => [num(r[lon]), num(r[lat])] };
  const seats = codeSeats(geo);
  const hits = (i) => (table.rows ?? []).filter((r) => seats.has(String(r[i]))).length;
  const given = columns.indexOf(beat.key);
  const best = given >= 0 ? given : columns.map((_, i) => i).sort((a, b) => hits(b) - hits(a))[0];
  if (best === undefined || !hits(best))
    throw new Error(
      `data.json holds no coordinates and no column of ISO codes to place a circle (its columns are ${columns.join(", ")}): give lon and lat naming two columns of data.json, or key naming its column of ISO codes (e.g. key: "code")`,
    );
  return { column: columns[best], at: (r) => seats.get(String(r[best])) ?? null };
}
