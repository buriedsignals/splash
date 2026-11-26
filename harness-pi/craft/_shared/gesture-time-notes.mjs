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

/**
 * THE VIDEO'S NOTE beside its reading (ax, ay): on the side it fits (right first), stepped by whole leads until it
 * clears the notes already placed AND the drawn lines; at each distance the other side is tried before stepping
 * further. mvq39 (gx-line video, Qwen, 2026-11-17) set "pic de 1973 : 46,2 Mt" on the thirty-year plateau right of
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
  let chosen = null;
  // Past the near steps, every lead up to the plot's edges before falling back onto a line: sealed2-wp-world-rise
  // (12B, 2026-11-25) set a 470-px compare note on three lines when the space six leads above them was free.
  const far = Number.isFinite(plot.bottom) ? Math.ceil((plot.bottom - plot.top) / lead) : 0;
  const steps = [...VIDEO_STEPS, ...Array.from({ length: Math.max(0, far - 4) }, (_, k) => [-(k + 5), k + 5]).flat()];
  for (const step of steps) {
    for (const dx of sides) {
      const c = { x: ax + dx, y: ay - gap + step * lead, width };
      if (c.y - lead < plot.top || (Number.isFinite(plot.bottom) && c.y > plot.bottom) || !clearOfNotes(c)) continue;
      fallback ??= { dx, step };
      if (!crossesLine(lines, boxOf(c))) chosen = { dx, step };
      if (chosen) break;
    }
    if (chosen) break;
  }
  const { dx, step } = chosen ?? fallback ?? { dx: sides[0], step: 0 };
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
export function referenceLabelX(value, runs, X, Y, W, H) {
  const at = Y(value);
  const blocked = (from, to) => runs.flat().some((q) => Number.isFinite(q.y1) && X(q.t) >= from && X(q.t) <= to && Y(q.y1) >= at - H * 0.08 && Y(q.y1) <= at + H * 0.01);
  return blocked(0, W * 0.15) && !blocked(W * 0.85, W) ? W - 6 : 6;
}
