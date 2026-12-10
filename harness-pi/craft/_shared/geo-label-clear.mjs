import { layoutLabel } from "./label-layout.mjs";
/**
 * Whether a settlement's dot, ring included, lands on or touches one of a label's boxes ({x0,y0,x1,y1}).
 * gx-locator static (the 12B, 2026-11-15): Dnipro's ring sat on the « Z » of the subject's « Zaporizhzhia », and a
 * reader gives the station the dot nearest its name. Such a settlement is left off the plate.
 */
export function dotUnderLabel(boxes, cx, cy, r, gap = 2) {
  const m = r + gap;
  return boxes.some((b) => cx > b.x0 - m && cx < b.x1 + m && cy > b.y0 - m && cy < b.y1 + m);
}

/**
 * Where a named place's « name value » sits around its ring: below, above, right or left, clear of the boxes already
 * placed and inside the map band; else nudged, else on a leader line, else dropped (label-layout.mjs, plan U8).
 * Below only, the band's clip cut « Malta 1.10 » in half and, set above, it ran into « Andorra 1.08 »
 * (sealed2-fr-europe-lowest, 2026-11-24); with every seat taken it used to print on a taken one (sealed5 br-states).
 */
export function seatName(args) {
  return layoutLabel(args);
}

/**
 * The rings a named place's label must not cover, as label boxes ({x0,x1,y0,y1}), one per ringed place drawn as a
 * circle at its seat. sealed6-me-water-stress (Qwen3.5-9B, 2026-12-09): « Bahrain 133.7 % » sat on Kuwait's ring and
 * « Qatar 431.0 % » on the United Arab Emirates', because labels were kept clear of each other only.
 */
export function ringBoxes(rings, gap = 2) {
  return rings.map(({ x, y, r }) => ({ x0: x - r - gap, x1: x + r + gap, y0: y - r - gap, y1: y + r + gap }));
}
