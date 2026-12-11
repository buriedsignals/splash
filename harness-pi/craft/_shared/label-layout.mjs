/**
 * One label, one pass (plan U8): the seats around its anchor, then the same seats nudged within the anchor's
 * tolerance, then a seat farther out on a leader line, then nothing — dropped and said, never drawn on another label.
 * sealed5 br-states (2026-11-29): with every ring seat taken, seatName fell back to a taken one, and state names were
 * printed on top of each other. Boxes are {x0,x1,y0,y1}; `placed` grows with each box drawn, and an anchor's own
 * ring is never covered.
 */

const overlaps = (a, b) => !(a.x1 <= b.x0 || a.x0 >= b.x1 || a.y1 <= b.y0 || a.y0 >= b.y1);

/** The rings of an SVG path made of straight segments, each a list of [x, y]. */
const ringsOf = (d) =>
  String(d ?? "")
    .split(/(?=M)/)
    .map((part) => {
      const n = part.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      return Array.from({ length: n.length >> 1 }, (_, i) => [n[2 * i], n[2 * i + 1]]);
    })
    .filter((ring) => ring.length > 2);

/** Whether a point lies in a path's shape (even-odd). */
export function inShape(d, px, py) {
  let inside = false;
  for (const ring of ringsOf(d))
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  return inside;
}

/** Whether a shape holds a whole label box: its corners and the middle of its long sides. */
export const holdsBox = (d, b) => [b.x0, (b.x0 + b.x1) / 2, b.x1].every((x) => inShape(d, x, b.y0) && inShape(d, x, b.y1));

/** Whether the segment (x1,y1)→(x2,y2) passes through box b (Liang–Barsky). */
export function segmentCrosses(x1, y1, x2, y2, b) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let lo = 0;
  let hi = 1;
  for (const [p, q] of [
    [-dx, x1 - b.x0],
    [dx, b.x1 - x1],
    [-dy, y1 - b.y0],
    [dy, b.y1 - y1],
  ]) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) lo = Math.max(lo, t);
    else hi = Math.min(hi, t);
    if (lo > hi) return false;
  }
  return true;
}

/**
 * Where a label of width `w` sits around an anchor at (x, y) with ring radius `r`: { kind, x, y, anchor, b, leader? }.
 * kind is "seat" (below, above, right, left), "nudged" (one of those moved by at most `tolerance` px), "leader"
 * (farther out, with leader = {x1,y1,x2,y2} from the ring to the label) or "dropped" (no box drawn; `note` says why).
 * On a map, `own` is the place's outline and `others` the outlines of the other places drawn: a name its own place can
 * hold sits in it, and one that would stand on another place is left off: its class is already painted. "Saudi Arabia 974.2 %" was printed
 * on Yemen, below the whole of Saudi Arabia (sealed6-me-water-stress, Qwen3.5-9B, read 2026-12-11).
 */
export function layoutLabel({ x, y, r: reach, w, fontSize, box, placed, tolerance = fontSize * 2, name = "label", own = undefined, others = [] }) {
  // A ring is a radius; a shape that outlines itself reaches a different distance on each side (extentOf).
  const side = typeof reach === "number" ? { left: reach, right: reach, up: reach, down: reach } : reach;
  const r = Math.max(side.left, side.right, side.up, side.down);
  const up = fontSize * 0.8;
  const down = fontSize * 0.25;
  const at = (px, py, anchor) => {
    const x0 = anchor === "middle" ? px - w / 2 : anchor === "end" ? px - w : px;
    return { x: px, y: py, anchor, b: { x0: x0 - 2, x1: x0 + w + 2, y0: py - up, y1: py + down } };
  };
  const ring = { x0: x - side.left, x1: x + side.right, y0: y - side.up, y1: y + side.down };
  const inside = (b) => !box || (b.x0 >= box.x && b.x1 <= box.x + box.width && b.y0 >= box.y && b.y1 <= box.y + box.height);
  const free = (b) => inside(b) && !overlaps(b, ring) && placed.every((p) => !overlaps(b, p));
  const take = (seat, kind, extra = {}) => {
    placed.push(seat.b);
    return { ...seat, kind, ...extra };
  };

  const seats = [
    at(x, y + side.down + fontSize, "middle"),
    at(x, y - side.up - fontSize * 0.4, "middle"),
    at(x + side.right + 4, y + fontSize * 0.3, "start"),
    at(x - side.left - 4, y + fontSize * 0.3, "end"),
  ];
  if (own) {
    const spots = [];
    for (let dx = -side.left; dx <= side.right; dx += fontSize / 2) for (let dy = -side.up; dy <= side.down; dy += fontSize / 2) spots.push([dx, dy]);
    spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const home = spots.map(([dx, dy]) => at(x + dx, y + dy + fontSize * 0.3, "middle")).find((s) => inside(s.b) && placed.every((p) => !overlaps(s.b, p)) && holdsBox(own, s.b));
    if (home) return take(home, "seat");
  }
  const onAnother = (b) => others.some((d) => [0.1, 0.3, 0.5, 0.7, 0.9].some((f) => inShape(d, b.x0 + f * (b.x1 - b.x0), (b.y0 + b.y1) / 2)));
  const seat = seats.find((s) => free(s.b) && !onAnother(s.b));
  if (seat) return take(seat, "seat");

  const step = 2;
  const shifts = [];
  for (let dx = -tolerance; dx <= tolerance; dx += step)
    for (let dy = -tolerance; dy <= tolerance; dy += step) if (Math.hypot(dx, dy) <= tolerance) shifts.push([dx, dy]);
  shifts.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  // Moved off its place's edge beside other places, a name reads as a neighbour's, and a line across them is no clearer.
  if (others.length)
    return { ...seats[0], kind: "dropped", note: `NOTE — ${name}: its name fits neither in its outline nor beside it without standing on another place, so the map leaves it to the colour` };

  for (const [dx, dy] of shifts)
    for (const s of seats) {
      const moved = at(s.x + dx, s.y + dy, s.anchor);
      if (free(moved.b)) return take(moved, "nudged");
    }

  const crossesNone = (x1, y1, x2, y2) => placed.every((p) => !segmentCrosses(x1, y1, x2, y2, p));
  for (let reach = r + tolerance + fontSize; reach <= r + tolerance + fontSize * 8; reach += fontSize)
    for (let k = 0; k < 16; k++) {
      const a = Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 8);
      const cx = x + Math.cos(a) * reach;
      const cy = y + Math.sin(a) * reach;
      const anchor = Math.abs(Math.cos(a)) < 0.4 ? "middle" : Math.cos(a) > 0 ? "start" : "end";
      const s = at(cx, cy + (up - down) / 2, anchor);
      if (!free(s.b)) continue;
      const x1 = x + Math.cos(a) * r;
      const y1 = y + Math.sin(a) * r;
      const x2 = Math.min(Math.max(x1, s.b.x0), s.b.x1);
      const y2 = Math.min(Math.max(y1, s.b.y0), s.b.y1);
      if (crossesNone(x1, y1, x2, y2)) return take(s, "leader", { leader: { x1, y1, x2, y2 } });
    }

  return {
    ...seats[0],
    kind: "dropped",
    note: `NOTE — ${name}: no clear place within ${Math.round(tolerance + fontSize * 8)}px of its anchor, so it is left off rather than printed on another label`,
  };
}
