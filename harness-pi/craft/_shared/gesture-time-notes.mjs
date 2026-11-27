// THE STILL'S NOTES NUDGED CLEAR — pure arithmetic, run by GestureTimeStatic.tsx. Each note steps up or down by a
// fraction of its lead until its box touches no box already placed (end labels, fixed notes, earlier notes) and no
// drawn line. r8 on Osaurus (2026-11-12) set "36 pedelec riders killed" right of its reading, where the rising line
// ran through the words: the notes were kept clear of each other only.

const TRIES = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6, -6, 7, -7, 8];

const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;

/** Whether a box is crossed by any polyline ([[x, y], …] in pixels). */
export function crossesLine(lines, b) {
  return lines.some((pts) =>
    pts.slice(1).some(([x1, y1], i) => {
      const [x0, y0] = pts[i];
      const a = Math.max(Math.min(x0, x1), b.left);
      const c = Math.min(Math.max(x0, x1), b.right);
      if (c < a) return false;
      if (x1 === x0) return Math.max(y0, y1) >= b.top && Math.min(y0, y1) <= b.bottom;
      const yAt = (x) => y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
      return Math.max(yAt(a), yAt(c)) >= b.top && Math.min(yAt(a), yAt(c)) <= b.bottom;
    }),
  );
}

/**
 * @param {any[]} notes
 * @param {{ boxes: any[], boxOf: (n: any) => any, leadOf: (n: any) => number, fontSizeOf: (n: any) => number, plot: { top: number, bottom: number }, lines?: number[][][] }} opts
 * Moves each unfixed note's y in place. boxes: already-placed boxes (grows); boxOf(note) → its box; leadOf(note) → its
 * line lead; plot: { top, bottom }; lines: the drawn polylines a note must not sit on.
 */
export function nudgeNotes(notes, { boxes, boxOf, leadOf, plot, lines = [], fontSizeOf }) {
  for (const n of notes.filter((x) => x.fixed)) boxes.push(boxOf(n));
  for (const n of notes.filter((x) => !x.fixed)) {
    const step = leadOf(n) * 0.9;
    const y0 = n.y;
    for (const k of TRIES) {
      n.y = Math.max(plot.top + fontSizeOf(n), Math.min(plot.bottom - 2, y0 + k * step));
      const box = boxOf(n);
      if (!boxes.some((b) => hit(b, box)) && !crossesLine(lines, box)) break;
    }
    n.leader = Math.abs(n.y - y0) > step * 1.5;
    boxes.push(boxOf(n));
  }
  return notes;
}

const VIDEO_STEPS = [0, -1, 1, -2, 2, -3, 3, 4, -4];

/** Whether the segment (a → b) crosses a drawn line away from `a`, the reading it leaves (its own line passes there). */
export function leaderCrosses(lines, a, b, clear) {
  const cut = (p, q, r, s) => {
    const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
    if (!d) return null;
    const u = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
    const v = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])] : null;
  };
  return lines.some((pts) =>
    pts.slice(1).some((q, i) => {
      const at = cut(a, b, pts[i], q);
      return at && Math.hypot(at[0] - a[0], at[1] - a[1]) > clear;
    }),
  );
}

/**
 * THE VIDEO'S NOTE beside its reading (ax, ay): on the side it fits (right first), stepped by whole leads until it
 * clears the notes already placed AND the drawn lines, its leader (drawn past a lead and a fifth) crossing none; at
 * each distance the other side is tried before stepping further. A compare note set twelve leads under the world's
 * 2025 reading drew its leader through Africa's line (sealed3-ur-world-half, Qwen3.5-9B, 2026-11-27): a place whose
 * leader crosses a line is kept only when none other clears. mvq39 (gx-line video, Qwen, 2026-11-17) set "pic de 1973 : 46,2 Mt" on the thirty-year plateau right of
 * the peak, its halo erasing the line — notes cleared each other only; cleared of the line on the right side alone,
 * it fell four leads onto the comparison's rule, where the free space left of the peak sat unused. When nothing
 * clears the lines, the first place clear of the notes is kept (the old placement). Pushes into `placed`.
 * @param {{ width: number, gap: number, lead: number, fontSize: number, plot: { left?: number, top: number, right: number },
 *   placed: { x: number, y: number, width: number }[], lines?: number[][][], ax: number, ay: number }} o
 * @returns {{ dx: number, dy: number }}
 */
export function placeNoteBeside({ width, gap, lead, fontSize, plot, placed, lines = [], ax, ay }) {
  const right = gap;
  const left = -gap - width;
  const fitsRight = ax + gap + width <= plot.right;
  const fitsLeft = ax - gap - width >= (plot.left ?? -Infinity);
  const sides = fitsRight ? (fitsLeft ? [right, left] : [right]) : [left];
  const clearOfNotes = (c) => !placed.some((m) => Math.min(m.x + m.width, c.x + c.width) - Math.max(m.x, c.x) > -2 * gap && Math.abs(m.y - c.y) < lead * 0.9);
  const boxOf = (c) => ({ left: c.x, right: c.x + c.width, top: c.y - fontSize, bottom: c.y + fontSize * 0.3 });
  let fallback = null;
  let crossed = null;
  let chosen = null;
  const leaderOf = (c, dx) => (Math.abs(c.y - ay + gap) > lead * 1.2 ? [[ax, ay], [c.x + (dx < 0 ? width : 0), c.y + gap * 0.3]] : null);
  // Past the near steps, every lead up to the plot's edges before falling back onto a line: sealed2-wp-world-rise
  // (12B, 2026-11-25) set a 470-px compare note on three lines when the space six leads above them was free.
  const far = Number.isFinite(plot.bottom) ? Math.ceil((plot.bottom - plot.top) / lead) : 0;
  const steps = [...VIDEO_STEPS, ...Array.from({ length: Math.max(0, far - 4) }, (_, k) => [-(k + 5), k + 5]).flat()];
  for (const step of steps) {
    for (const dx of sides) {
      const c = { x: ax + dx, y: ay - gap + step * lead, width };
      if (c.y - lead < plot.top || (Number.isFinite(plot.bottom) && c.y > plot.bottom) || !clearOfNotes(c)) continue;
      fallback ??= { dx, step };
      if (!crossesLine(lines, boxOf(c))) {
        const leader = leaderOf(c, dx);
        if (leader && leaderCrosses(lines, leader[0], leader[1], gap * 2)) crossed ??= { dx, step };
        else chosen = { dx, step };
      }
      if (chosen) break;
    }
    if (chosen) break;
  }
  const { dx, step } = chosen ?? crossed ?? fallback ?? { dx: sides[0], step: 0 };
  const dy = -gap + step * lead;
  placed.push({ x: ax + dx, y: ay + dy, width });
  return { dx, dy };
}

/**
 * A point's note sits above it unless its own line climbs into the note's span (screen y grows downward): there the
 * note's ground would hide the line it names. `toRight` is the side the note hangs to.
 */
export function noteBelow(pts, at, span, toRight) {
  const near = pts.filter((p) => (toRight ? p.x > at.x && p.x <= at.x + span : p.x < at.x && p.x >= at.x - span));
  if (!near.length) return false;
  const up = at.y - Math.min(...near.map((p) => p.y));
  const down = Math.max(...near.map((p) => p.y)) - at.y;
  return up > down;
}

/**
 * Where a reference rule's words stand: its left end, unless a drawn line passes there through the band the words take
 * just above the rule and the right end is clear. "4.85 in 1950" at the left end of a rule at World's 1950 reading
 * covered the start of World's own line (sealed2-fr-world-halved, Qwen3.5-9B, 2026-11-26).
 * @param runs  each drawn line's readings { t, y1 } in the window
 */
export function referenceLabelX(value, runs, X, Y, W, H, width = W * 0.15) {
  const at = Y(value);
  const [top, bottom] = [at - H * 0.08, at + H * 0.01];
  // A line passes through [from, to] × the band when any of its segments enters that box (readings can be far apart).
  const blocked = (from, to) =>
    runs.some((run) => {
      const pts = run.filter((q) => Number.isFinite(q.y1)).map((q) => [X(q.t), Y(q.y1)]);
      if (pts.length === 1) return crossesLine([[pts[0], pts[0]]], { left: from, right: to, top, bottom });
      return crossesLine([pts], { left: from, right: to, top, bottom });
    });
  // The page sets words right of a point left of 58 % and left of one past it, 8 px off (GestureTimeWeb).
  const spanOf = (x) => (x / W > 0.58 ? [x - 8 - width, x - 8] : [x + 8, x + 8 + width]);
  const clear = (x) => !blocked(...spanOf(x));
  // Both ends crossed (sealed2-fr-world-halved: World starts on the rule, Africa crosses it in 2010): the first clear
  // stretch walking in from the ends.
  const inward = Array.from({ length: 19 }, (_, k) => (k % 2 ? W - 6 - (W * (k + 1)) / 40 : 6 + (W * k) / 40)).slice(1);
  const found = [6, W - 6, ...inward].find((x) => x >= 0 && x <= W && clear(x));
  if (found !== undefined) return found;
  return blocked(...spanOf(6)) && !blocked(...spanOf(W - 6)) ? W - 6 : 6;
}

// A level compare's figure belongs to its stem (x, from the level at yTop down to the later reading at yBottom). The
// page sets it right of x left of 58 % and left of it past, 8 px off (GestureTimeWeb); above its y, or just below it.
// The first place along the stem no line passes through: above the level, just under it, the stem's middle, its foot.
export function stemFigureAt(x, yTop, yBottom, lines, width, lh, W, H) {
  const [left, right] = x / W > 0.58 ? [x - 8 - width, x - 8] : [x + 8, x + 8 + width];
  const boxOf = ({ y, below }) => (below ? { left, right, top: y + lh * 0.25, bottom: y + lh * 1.25 } : { left, right, top: y - lh * 1.1, bottom: y });
  const [hi, lo] = [Math.min(yTop, yBottom), Math.max(yTop, yBottom)];
  const tries = [
    { y: hi, below: false },
    { y: hi, below: true },
    { y: (hi + lo) / 2 + lh * 0.55, below: false },
    { y: lo, below: false },
    { y: lo, below: true },
  ].filter((t) => boxOf(t).top >= 0 && boxOf(t).bottom <= H);
  return tries.find((t) => !crossesLine(lines, boxOf(t))) ?? { y: hi, below: false };
}

/**
 * Where a web note stands along the plot, as CSS: a stretch away from its anchor (right of it on the left half, left
 * of it on the right half), but never past the plot's own edge, where it printed over a y tick at 375 px ("pic de
 * 1973 : 46,2 Mt" over "50", gx-area-and-stacked-area web re-render, 2026-11-27). The words keep a fixed CSS size, so
 * `textPx` is known at build; where the stretch is too short, the note slides along it.
 */
export function noteAnchorCss(xPct, textPx) {
  return xPct > 58
    ? { right: `min(calc(${(100 - xPct).toFixed(3)}% + 8px), calc(100% - ${textPx}px))` }
    : { left: `min(calc(${xPct.toFixed(3)}% + 8px), calc(100% - ${textPx}px))` };
}
