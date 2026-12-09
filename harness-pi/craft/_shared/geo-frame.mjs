// A camera that follows the story's countries (Rémy, 2026-11-28: the maps follow the subject, not Europe).
// A kit's worked example keeps its own camera when every country the story names already fits in it; otherwise
// the camera is the box of those countries' main parts — a far island (the Canaries, Réunion) does not pull it.

const partsOf = (feature) =>
  feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.type === "MultiPolygon" ? feature.geometry.coordinates : [];

function boxOf(ring) {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < west) west = lon;
    if (lon > east) east = lon;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  return { west, east, south, north };
}

/** A country's main parts: each at least a twentieth of its largest; a part across the antimeridian is never one. */
export function mainParts(feature) {
  const parts = partsOf(feature).map((poly) => boxOf(poly[0])).filter((b) => b.east - b.west <= 180);
  const size = (b) => (b.east - b.west) * (b.north - b.south);
  const largest = Math.max(0, ...parts.map(size));
  return parts.filter((b) => size(b) >= largest / 20);
}

/** The Europe window, [[west, south], [east, north]]: the one camera a study of Europe's places keeps (plan U13). */
export const EUROPE_WINDOW = Object.freeze([Object.freeze([-25, 34]), Object.freeze([42, 68])]);

/** The designed Europe grids' window, [west, south, east, north]: the Europe window widened to hold Nordkapp and the
 *  Caucasus, which the tile and hex cartograms seat (their camera when every place is one the grid holds). */
export const EUROPE_GRID_WINDOW = Object.freeze([EUROPE_WINDOW[0][0], EUROPE_WINDOW[0][1], 50, 72]);

/** The Europe window for a study of sites (stations, plants): Iceland to the Urals' foot, north to Nordkapp — sites
 *  stand where countries' main parts do not reach. */
export const EUROPE_SITES_WINDOW = Object.freeze([Object.freeze([-24.6, 34.5]), Object.freeze([46.8, 71.2])]);

/** The web choropleth's worked plate, [[west, south], [east, north]]: Iceland west, Turkey east, Nordkapp north — the
 *  box its baked Europe plate was measured in (bake.mjs keeps it when no --bounds is given). */
export const EUROPE_CHOROPLETH_PLATE = Object.freeze([Object.freeze([-24.5, 34.5]), Object.freeze([44.9, 71.2])]);

/** The static contour map's worked field window, [[west, south], [east, north]]: the box its Europe distance field
 *  was measured in. */
export const EUROPE_FIELD_WINDOW = Object.freeze([Object.freeze([-25, 34]), Object.freeze([45, 72])]);

/** As far as a Europe study's own sites reach (the Azores, the Canaries, the Urals, Svalbard): a video kit keeps its
 *  worked example's camera when every site stands inside it. */
export const EUROPE_REACH = Object.freeze([Object.freeze([-32, 27]), Object.freeze([60, 82])]);

/** The places the Europe file held (the map's first 64 shapes): a study among them keeps the Europe window. */
export const EUROPE_CODES = new Set(
  "ALA ALB AND ARM AUT AZE BEL BGR BIH BLR CHE CYP CZE DEU DNK DZA ESP EST FIN FRA FRO GBR GEO GGY GRC GRL HRV HUN IMN IRL IRN IRQ ISL ITA JEY LBN LIE LTU LUX LVA MAR MCO MDA MKD MLT MNE NLD NOR POL PRT ROU RUS SMR SRB SVK SVN SWE SYR TUN TUR UKR VAT".split(" "),
);

/** A place the Europe window holds: one the Europe file held, with land inside the window. */
export function inEuropeWindow(feature, iso = (f) => f.properties.iso) {
  const [[w, s], [e, n]] = EUROPE_WINDOW;
  return EUROPE_CODES.has(iso(feature)) && partsOf(feature).some((poly) => poly[0].some(([lon, lat]) => lon >= w && lon <= e && lat >= s && lat <= n));
}

/**
 * The one camera decision every map shares (plan U13): the Europe window when every place drawn is one it holds,
 * otherwise the padded box of the places' main parts. Places either side of the antimeridian keep the side holding
 * most of their parts, since a flat camera cannot wrap. Codes are ISO alpha-3 or admin-1 ("BR-SP", "US-NV").
 * @returns [[west, south], [east, north]]
 */
export function cameraFor(features, codes, iso = (f) => f.properties.iso) {
  const want = new Set(codes);
  const chosen = features.filter((f) => want.has(iso(f)));
  if (!chosen.length) return EUROPE_WINDOW;
  if (chosen.every((f) => inEuropeWindow(f, iso))) return EUROPE_WINDOW;
  let parts = chosen.flatMap(mainParts);
  if (Math.max(...parts.map((b) => b.east)) - Math.min(...parts.map((b) => b.west)) > 180) {
    const east = parts.filter((b) => (b.west + b.east) / 2 >= 0).length >= parts.length / 2;
    parts = parts.filter((b) => (b.west + b.east) / 2 >= 0 === east);
  }
  const west = Math.min(...parts.map((b) => b.west));
  const east = Math.max(...parts.map((b) => b.east));
  const south = Math.min(...parts.map((b) => b.south));
  const north = Math.max(...parts.map((b) => b.north));
  const pad = Math.max(admin1Only(chosen, iso) ? 0.5 : 2, 0.12 * Math.max(east - west, north - south));
  return [
    [Math.max(-180, west - pad), Math.max(-84, south - pad)],
    [Math.min(180, east + pad), Math.min(84, north + pad)],
  ];
}

const admin1Only = (features, iso) => features.every((f) => /^[A-Z]{2}-/.test(iso(f)));

/**
 * @param features  the shapes file's features
 * @param codes     the ISO alpha-3 codes the story draws
 * @param fallback  the worked example's camera, [[west, south], [east, north]]
 * @param iso       a feature's code (default: properties.iso)
 * @returns [[west, south], [east, north]]
 */
export function cameraOnCountries(features, codes, fallback, iso = (f) => f.properties.iso) {
  const want = new Set(codes);
  const parts = features.filter((f) => want.has(iso(f))).flatMap(mainParts);
  if (!parts.length) return fallback;
  const [[fw, fs], [fe, fn]] = fallback;
  if (parts.every((b) => b.west >= fw && b.east <= fe && b.south >= fs && b.north <= fn)) return fallback;
  const west = Math.min(...parts.map((b) => b.west));
  const east = Math.max(...parts.map((b) => b.east));
  const south = Math.min(...parts.map((b) => b.south));
  const north = Math.max(...parts.map((b) => b.north));
  const pad = Math.max(2, 0.12 * Math.max(east - west, north - south));
  return [
    [Math.max(-180, west - pad), Math.max(-84, south - pad)],
    [Math.min(180, east + pad), Math.min(84, north + pad)],
  ];
}

const lonLatOfPoint = (p) => (Array.isArray(p) ? [p[0], p[1]] : [p?.lon, p?.lat]);

/**
 * A camera over the story's own points (sites, stations, cells) and the countries it names.
 * Same rule as cameraOnCountries: the worked example's camera is kept, by identity, when every point and every named
 * country's main parts fit in it; otherwise the padded union box of the points and those parts, clamped to ±180° / ±84°.
 * A union wider than 180° (sites either side of the antimeridian) keeps only the side holding most of the points,
 * since a flat camera cannot wrap.
 *
 * @param features  the shapes file's features
 * @param points    [lon, lat] pairs or { lon, lat } objects
 * @param codes     the ISO alpha-3 codes the story names (may be empty)
 * @param fallback  the worked example's camera, [[west, south], [east, north]]
 * @returns [[west, south], [east, north]]
 */
export function cameraOverPoints(features, points, codes, fallback, iso = (f) => f.properties.iso) {
  const pts = (points ?? []).map(lonLatOfPoint).filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180);
  const want = new Set(codes ?? []);
  const parts = want.size ? features.filter((f) => want.has(iso(f))).flatMap(mainParts) : [];
  let boxes = [...pts.map(([lon, lat]) => ({ west: lon, east: lon, south: lat, north: lat })), ...parts];
  if (!boxes.length) return fallback;
  const [[fw, fs], [fe, fn]] = fallback;
  if (boxes.every((b) => b.west >= fw && b.east <= fe && b.south >= fs && b.north <= fn)) return fallback;
  if (Math.max(...boxes.map((b) => b.east)) - Math.min(...boxes.map((b) => b.west)) > 180) {
    const ref = pts.length ? pts.map(([lon]) => lon) : boxes.map((b) => (b.west + b.east) / 2);
    const eastSide = ref.filter((lon) => lon >= 0).length >= ref.length / 2;
    boxes = boxes.filter((b) => (b.west + b.east) / 2 >= 0 === eastSide);
  }
  const west = Math.min(...boxes.map((b) => b.west));
  const east = Math.max(...boxes.map((b) => b.east));
  const south = Math.min(...boxes.map((b) => b.south));
  const north = Math.max(...boxes.map((b) => b.north));
  const pad = Math.max(2, 0.12 * Math.max(east - west, north - south));
  return [
    [Math.max(-180, west - pad), Math.max(-84, south - pad)],
    [Math.min(180, east + pad), Math.min(84, north + pad)],
  ];
}
