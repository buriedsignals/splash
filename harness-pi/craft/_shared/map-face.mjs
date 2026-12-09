// THE FACE A MAP LABEL IS ASKED OF MAPTILER IN. MapTiler serves 18 families, in Regular, Medium and Bold; a register
// set in a house face it does not serve (Source Sans 3, a newsroom's own) came back as Noto Sans, and the bake's
// substitution guard refused the whole map (sealed6-ca-interprovincial-flow, the static choropleth, 2026-12-09). The
// map's labels stand in with the served family on the register's own ladder (`mapLabelFamily`), said once on the log;
// the panel beside the map keeps the house face.
import { mapLabelFamily, maptilerFace } from "#shared/map-beat/glyphs.mjs";

/** FAMILIES MAPTILER SERVES UNDER ANOTHER NAME, measured against its font endpoint on 2026-12-09 (each face's 0-255
 *  glyph range hashed against Noto Sans): "Source Sans 3" Regular, Medium and Bold come back as Noto Sans, only its
 *  Italic is real; the same design is served as "Source Sans Pro" in Regular, Bold and Italic (not Medium). The shared
 *  list (`SERVED_BY_MAPTILER`) still names "Source Sans 3", so its ladder never stands in. */
const SERVED_AS = { "Source Sans 3": { family: "Source Sans Pro", weights: [400, 700] } };
const said = new Set();
/** The served weight nearest the register's: 600 reads as Bold, a light or black weight as the nearest served one. */
const servedWeight = (w) => {
  const n = Number(w);
  if (!Number.isFinite(n)) return w;
  return n >= 600 ? 700 : n >= 500 ? 500 : 400;
};

export function mapFace(r) {
  const family = String(r.mapFamily ?? r.fontFamily ?? "");
  const renamed = SERVED_AS[family];
  if (renamed) {
    const w = servedWeight(r.fontWeight);
    const weight = renamed.weights.includes(w) ? w : renamed.weights.reduce((a, z) => (Math.abs(z - w) < Math.abs(a - w) ? z : a));
    if (!said.has(family)) {
      said.add(family);
      console.log(`map labels: MapTiler serves ${family} as ${renamed.family} (${renamed.weights.join(", ")}); the panel keeps ${family}`);
    }
    return maptilerFace({ ...r, mapFamily: renamed.family, fontWeight: weight });
  }
  const role = /serif/i.test(family) && !/sans/i.test(family) ? "serif" : "sans";
  const { family: served, stoodInFor } = mapLabelFamily(family, { role });
  if (stoodInFor && !said.has(stoodInFor)) {
    said.add(stoodInFor);
    console.log(`map labels: ${served} stands in for the house face ${stoodInFor}, which MapTiler does not serve (the panel keeps ${stoodInFor})`);
  }
  return maptilerFace({ ...r, mapFamily: served, fontWeight: servedWeight(r.fontWeight) });
}
