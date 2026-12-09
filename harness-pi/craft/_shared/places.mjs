// One geography for every map kit: the world's countries (shapes.geojson, ISO alpha-3) and, where a beat's keys name
// them, a country's subdivisions (admin1.geojson, ISO 3166-2: CA-ON, US-NV, BR-SP). Kits that read shapes.geojson
// themselves drew countries only, and several only Europe's: sealed6-ca-interprovincial-flow (gemma-4-12b, 2026-12-06)
// had provinces no flow kit could place. A kit reads its places here, so a story anywhere, at either level, is drawn.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { REGION_CODE, withRegions } from "./admin1.mjs";

/** The codes a map joins on, for a refusal to name. */
export const PLACE_CODES = "ISO 3166 alpha-3 country codes (FRA, BRA, CAN…) or ISO 3166-2 subdivision codes (CA-ON, US-NV, BR-SP…)";

/**
 * The shapes beside `here` (the beat folder) for a beat keyed by `keys`: every country, and where some keys are
 * subdivision codes, their country drawn as its subdivisions (admin1.mjs). Never null: an absent file is no features.
 */
export function readPlaces(here, keys = []) {
  const file = join(here, "shapes.geojson");
  const shapes = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { type: "FeatureCollection", features: [] };
  return withRegions(shapes, (keys ?? []).filter((k) => k !== null && k !== undefined).map(String), here);
}

/** The codes among `codes` no feature carries, in order, once each. */
export function unknownPlaces(features, codes) {
  const known = new Set((features ?? []).map((f) => f.properties?.iso));
  return [...new Set(codes.map(String))].filter((c) => !known.has(c));
}

/** Whether a code is a subdivision's (ISO 3166-2) rather than a country's. */
export const isSubdivision = (code) => REGION_CODE.test(String(code));
