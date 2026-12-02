/**
 * One label, one pass (plan U8): the seats around its anchor, then the same seats nudged within the anchor's
 * tolerance, then a seat farther out on a leader line, then nothing — dropped and said, never drawn on another label.
 * sealed5 br-states (2026-11-29): with every ring seat taken, seatName fell back to a taken one, and state names were
 * printed on top of each other. Boxes are {x0,x1,y0,y1}; `placed` grows with each box drawn, and an anchor's own
 * ring is never covered.
 */

const overlaps = (a, b) => !(a.x1 <= b.x0 || a.x0 >= b.x1 || a.y1 <= b.y0 || a.y0 >= b.y1);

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
 */
export function layoutLabel({ x, y, r: reach, w, fontSize, box, placed, tolerance = fontSize * 2, name = "label" }) {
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
  const seat = seats.find((s) => free(s.b));
  if (seat) return take(seat, "seat");

  const step = 2;
  const shifts = [];
  for (let dx = -tolerance; dx <= tolerance; dx += step)
    for (let dy = -tolerance; dy <= tolerance; dy += step) if (Math.hypot(dx, dy) <= tolerance) shifts.push([dx, dy]);
  shifts.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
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
