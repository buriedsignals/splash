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
