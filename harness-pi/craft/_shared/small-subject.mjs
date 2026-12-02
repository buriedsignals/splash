// A named subject drawn too small for a reader to find gets a locator dot and its name (plan U16). sealed5
// us-states-map drew DC as a speck with no label on both students; sealed5 cc-asia-map (12B) rang East Timor with a
// 9px circle and no name. The floor is the eval's (MIN_SUBJECT_AREA in eval/semantic-checks.ts): 400 drawn units², a
// 20 by 20 square, under which DC at the US-states scale and Timor-Leste at the Asia scale both fall.
export const MIN_DRAWN_AREA = 400;

/** The rings a path draws, as absolute points (M/L/H/V/C/S/Q/T/A/Z, relative forms included). */
function pathRings(d) {
  const rings = [];
  let ring = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  for (const [, cmd, body] of String(d).matchAll(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g)) {
    const n = (body.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") {
      if (ring.length) rings.push(ring);
      ring = [];
      [x, y] = [sx, sy];
      continue;
    }
    const step = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 }[C] ?? 2;
    for (let i = 0; i + step <= n.length; i += step) {
      if (C === "H") x = rel ? x + n[i] : n[i];
      else if (C === "V") y = rel ? y + n[i] : n[i];
      else [x, y] = rel ? [x + n[i + step - 2], y + n[i + step - 1]] : [n[i + step - 2], n[i + step - 1]];
      if (C === "M" && i === 0) {
        if (ring.length) rings.push(ring);
        ring = [];
        [sx, sy] = [x, y];
      }
      ring.push([x, y]);
    }
  }
  if (ring.length) rings.push(ring);
  return rings;
}

/** The area a path paints, every ring added (a multi-part place counts all its parts). */
export function drawnArea(d) {
  let total = 0;
  for (const ring of pathRings(d)) {
    let a = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[(i + 1) % ring.length];
      a += x1 * y2 - x2 * y1;
    }
    total += Math.abs(a) / 2;
  }
  return total;
}

/**
 * The subjects among `keys` (the accent, the ringed and the named places) drawn on less than `minArea`: each gets a
 * locator dot at its seat and its name. A place no gesture marks gets nothing, however small.
 * @param {{ key: string, d: string }[]} cells
 * @param {(string|null|undefined)[]} keys
 * @param {number} [minArea]
 */
export function smallSubjects(cells, keys, minArea = MIN_DRAWN_AREA) {
  const wanted = new Set(keys.filter(Boolean));
  return cells.filter((c) => wanted.has(c.key) && c.d && drawnArea(c.d) < minArea).map((c) => c.key);
}
