// A map prints the journalist's whole takeaway before any shorter form (Rémy, 2026-11-23): the copy ladder is walked
// title form by title form, every other cut (column share, standfirst, reading, note, eyebrow, credit placement) tried
// under the whole title first. The standfirst comes next for the same reason: its first form opens with the
// journalist's own limits, which a shorter form may not carry (sealed2-fr-europe-lowest, Qwen3.5-9B, 2026-11-25: the
// plate printed "One circle per country." with room for the whole standfirst once the credit crossed the foot). A
// stable sort keeps each kit's own order inside one title and standfirst. Browser-safe.
const formOf = (rung, ...keys) => {
  for (const key of keys) if (typeof rung[key] === "number") return rung[key];
  return 0;
};
export const headlineLast = (rungs) =>
  [...rungs].sort((a, b) => formOf(a, "title", "t") - formOf(b, "title", "t") || formOf(a, "limit", "l") - formOf(b, "limit", "l"));
