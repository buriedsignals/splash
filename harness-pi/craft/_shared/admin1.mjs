// Sub-national regions — cantons, voivodeships, Greek regions, governorates — from Natural Earth admin-1 (public
// domain, 1:10m simplified), keyed by their ISO 3166-2 code (CH-ZH, PL-MZ, GR-I, TN-61). A table of one country's
// regions had no shape on the map: the world file holds countries only, and stress-n (26 Swiss cantons), stress-ad
// (Polish voivodeships), stress-r (Greek regions, written in Greek) and stress-x (Tunisian governorates, in Arabic)
// could only become charts. admin1.geojson sits beside shapes.geojson in every beat; withRegions swaps a country's
// outline for its regions when a beat's rows are keyed by region codes.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { distance } from "./country-names.mjs";

export const REGION_CODE = /^[A-Z]{2}-[A-Z0-9]{1,3}$/;

// The administrative word a source writes before the name, in the languages Natural Earth's names carry: the Greek
// file reads "Περιφέρεια Αττικής", the Arabic "ولاية صفاقس", the Polish "województwo mazowieckie".
const PREFIX = /^(wojewodztwo|περιφερεια|ولاية|محافظة|كانتون|canton( of| de| du)?|kanton|cantone( di| del| dei)?|region( of)?|province( of| de)?|provincia( de| di)?|governorate( of)?|voivodeship)\s+/;

/** A region name with case, accents, emoji, the Arabic article and the administrative word taken off. */
export function regionNorm(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .toLowerCase()
    .replace(/[-‐–'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(PREFIX, "")
    .replace(/^ال/, "")
    .trim();
}

// Greek writes the region in the genitive after "Περιφέρεια" ("Δυτικής Μακεδονίας") and a table in the nominative
// ("Δυτική Μακεδονία"); five letters of each word hold both.
const stem = (s) => regionNorm(s).split(" ").map((w) => w.slice(0, 5)).join(" ");

const files = new Map();
/** The admin-1 features beside `dir` (the beat folder), each with its normalised names; [] when the file is absent. */
export function readAdmin1(dir) {
  const path = join(dir, "admin1.geojson");
  if (files.has(path)) return files.get(path);
  const features = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).features ?? [] : [];
  for (const f of features) {
    const names = String(f.properties.names ?? f.properties.name ?? "").split("|").filter(Boolean);
    f.norms = new Set(names.map(regionNorm));
    f.stems = new Set(names.map(stem));
  }
  files.set(path, features);
  return features;
}

function candidates(name, pool) {
  const given = String(name ?? "").trim();
  if (REGION_CODE.test(given.toUpperCase())) {
    const code = pool.filter((f) => f.properties.iso === given.toUpperCase());
    if (code.length) return code;
  }
  const n = regionNorm(given);
  if (!n) return [];
  const exact = pool.filter((f) => f.norms.has(n));
  if (exact.length) return exact;
  const s = stem(given);
  return pool.filter((f) => f.stems.has(s));
}

/**
 * The region codes of `names` when most of them are one country's regions, else null. A name that country holds no
 * region for comes back null in `codes`, with the closest region's name in `closest`.
 * @returns {{ adm0: string, codes: (string|null)[], closest: Record<string, string> } | null}
 */
export function regionCodesOf(names, dir) {
  const features = readAdmin1(dir);
  const given = names.filter((n) => n !== null && n !== undefined && String(n).trim() !== "");
  if (!features.length || given.length < 2) return null;
  const votes = new Map();
  for (const n of new Set(given.map(String))) for (const adm0 of new Set(candidates(n, features).map((f) => f.properties.adm0))) votes.set(adm0, (votes.get(adm0) ?? 0) + 1);
  const [adm0, hits] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0]);
  if (hits < Math.max(2, 0.6 * new Set(given.map(String)).size)) return null;
  const pool = features.filter((f) => f.properties.adm0 === adm0);
  const closest = {};
  const codes = names.map((n) => {
    const hit = candidates(n, pool);
    if (hit.length === 1) return hit[0].properties.iso;
    if (n !== null && n !== undefined && String(n).trim() !== "" && !(String(n) in closest)) {
      const k = regionNorm(n);
      closest[String(n)] = (hit.length ? hit : pool).map((f) => f.properties.name).reduce((a, b) => (distance(k, regionNorm(b)) < distance(k, regionNorm(a)) ? b : a));
    }
    return null;
  });
  return { adm0, codes, closest };
}

/**
 * The shapes a map draws for rows keyed by `keys`: when some keys are region codes, their country's outline gives way
 * to its regions (keyed by code, named in the file's own spelling); otherwise the shapes unchanged.
 */
export function withRegions(shapes, keys, dir) {
  const wanted = new Set(keys.map(String).filter((k) => REGION_CODE.test(k)));
  if (!shapes || !wanted.size) return shapes;
  const features = readAdmin1(dir);
  const countries = new Set(features.filter((f) => wanted.has(f.properties.iso)).map((f) => f.properties.adm0));
  if (!countries.size) return shapes;
  const regions = features
    .filter((f) => countries.has(f.properties.adm0))
    .map((f) => ({ type: "Feature", properties: { iso: f.properties.iso, name: f.properties.name, adm0: f.properties.adm0 }, geometry: f.geometry }));
  // The country stays under its regions as land: the regions come from another file, at another detail, and the
  // slivers between their edge and the neighbours' would otherwise show the page through the map.
  const [under, rest] = [(f) => countries.has(f.properties?.iso), (f) => !countries.has(f.properties?.iso)];
  const all = shapes.features ?? [];
  return { ...shapes, features: [...all.filter(rest), ...all.filter(under).map((f) => ({ ...f, properties: { ...f.properties, iso: `${f.properties.iso}-LAND` } })), ...regions] };
}
