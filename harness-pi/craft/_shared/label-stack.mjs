// Labels beside a stack, spread apart just enough to clear each other. Names sat at the middle of their member, and a
// member thinner than a line of text (solar's 0.06 TWh of Poland's 2015 total) was refused with "shorten the member
// names", which no name could meet (sealed6-pl-mix-change rerun, Qwen3.5-9B, 2026-12-10).

/**
 * Each label's centre, moved as little as possible so that neighbours stand at least `height` apart, in their given
 * order, between `lo` and `hi` when there is room for them all.
 * @param {number[]} ys     the wanted centres, in stack order
 * @param {number} height   a label's height plus the gap between two
 */
export function stackLabels(ys, height, lo, hi) {
  const order = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = order.map(([y]) => y);
  // Push down past each collision, then back up from the bottom bound, then down from the top bound.
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + height);
  out[out.length - 1] = Math.min(out[out.length - 1], hi);
  for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - height);
  out[0] = Math.max(out[0], lo);
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + height);
  const placed = [];
  order.forEach(([, i], k) => (placed[i] = out[k]));
  return placed;
}
