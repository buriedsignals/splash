// A name's leader line and another name: sealed6-ca-interprovincial-flow rerun (Qwen3.5-9B, 2026-12-10) drew Prince
// Edward Island's leader straight up through « Nova Scotia 11k ». Both seats sit a few px apart, both names went below
// them, and the farther name's line crossed the nearer one. In stage px throughout.

/** The leader a name pulled off its seat draws: seat to 2 px short of the nearest point of its box (as leaderOf). */
const leader = (seat, box) => {
  const x = Math.min(Math.max(seat.x, box.x), box.x + box.width);
  const y = Math.min(Math.max(seat.y, box.y), box.y + box.height);
  return [seat, { x, y }];
};

/** Whether the segment a→b passes through the box (shrunk by 1 px so a line that grazes an edge passes). */
export function segmentHitsBox([a, b], box) {
  const [x0, y0, x1, y1] = [box.x + 1, box.y + 1, box.x + box.width - 1, box.y + box.height - 1];
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]]) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

/** Whether a name at `box` (led from `seat`) and one already placed (`other`, led from `otherSeat`) cross: either
 *  leader through the other's name. */
export function leadersCross(seat, box, otherSeat, other) {
  return segmentHitsBox(leader(seat, box), other) || segmentHitsBox(leader(otherSeat, other), box);
}

/** `n` points along the leader, past its first 10 % (where it leaves its own band's end). */
export function leaderPoints(seat, box, n) {
  const [a, b] = leader(seat, box);
  return Array.from({ length: n }, (_, i) => {
    const t = 0.1 + (0.9 * (i + 1)) / n;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

/**
 * A leader that would run through another name bends around it: from the seat across, past the side of the name in the
 * way, then straight to its own name. Prince Edward Island's seat sits 18 px above Nova Scotia's, so every name placed
 * below « Nova Scotia 11k » was reached through it. Returns the bent path (stage px) or null when no side clears.
 */
export function elbowLeader(seat, box, others, gap = 6) {
  const straight = leader(seat, box);
  const crossed = others.filter((o) => segmentHitsBox(straight, o));
  if (!crossed.length) return null;
  const top = Math.min(...crossed.map((o) => o.y));
  const bottom = Math.max(...crossed.map((o) => o.y + o.height));
  const sides = [Math.max(...crossed.map((o) => o.x + o.width)) + gap, Math.min(...crossed.map((o) => o.x)) - gap];
  for (const x of sides) {
    if (x < box.x || x > box.x + box.width) continue;
    const end = { x, y: box.y > bottom ? box.y - 2 : box.y + box.height + 2 };
    if (box.y <= bottom && box.y + box.height >= top) continue;
    const path = [seat, { x, y: seat.y }, end];
    if (others.some((o) => segmentHitsBox([path[0], path[1]], o) || segmentHitsBox([path[1], path[2]], o))) continue;
    return path;
  }
  return null;
}
