const COMMA_LANGS = /^(fr|de|es|it|pt|nl|pl|cs|sk|sv|da|fi|nb|nn|no|ru|uk|tr|ro|hu|el|ca|hr|sl|bg|lt|lv|et|id)\b/i;

/**
 * The story's number format for scene.mjs `valueText` — `{ decimals, small, below, decimal, group }`. The decimal
 * separator follows the language (`beat.decimal` overrides it); the decimals follow the worked example's rule (one
 * from 1, two under) while the largest value is under 100, none past it, raised while `values` would print as ties;
 * `beat.decimals` overrides both.
 */
export function numberFormat({ lang, max, decimals, decimal, values }) {
  const sep = decimal ?? (COMMA_LANGS.test(lang ?? "en") ? "," : ".");
  const group = sep === "," ? " " : ",";
  if (decimals !== undefined) {
    if (!(Number.isInteger(decimals) && decimals >= 0 && decimals <= 3)) throw new Error(`decimals is ${JSON.stringify(decimals)}: give a whole number from 0 to 3`);
    // A 12B asked two decimals over fertility rates 0.717 and 0.720 and the video kit refused its own render
    // (sealed2-fr-korea-lowest, 2026-11-26): with the drawn values given, the asked decimals rise until they read apart.
    const asked = { decimals, small: decimals, below: 0, decimal: sep, group };
    const seen = [...new Set((values ?? []).filter(Number.isFinite))];
    const count = (d) => new Set(seen.map((v) => v.toFixed(d))).size;
    if (seen.length < 2 || count(decimals) === seen.length) return asked;
    const up = [1, 2, 3].map((k) => decimals + k).filter((d) => d <= 3);
    const d = up.find((x) => count(x) === seen.length) ?? up.find((x) => count(x) >= seen.length * 0.75) ?? decimals;
    return { ...asked, decimals: d, small: d };
  }
  const base = max < 100 ? { decimals: 1, small: 2, below: 0.995, decimal: sep, group } : { decimals: 0, small: 0, below: 0, decimal: sep, group };
  // Fertility rates of 0.66 to 6.1 at one decimal from 1 tied eleven drawn bars into six labels, and the kit refused its
  // own default (sealed2-fr-korea-lowest, 2026-11-24). With the drawn values given, take the fewest decimals (up to 3)
  // that print each one differently, else the fewest that pass assertLegibleLabels' measure, else the rule's own.
  const distinct = [...new Set((values ?? []).filter(Number.isFinite))];
  if (distinct.length < 2) return base;
  const text = (v, f) => Math.abs(v).toFixed(Math.abs(v) >= f.below || v === 0 ? f.decimals : f.small) + (v < 0 ? "-" : "");
  const labels = (f) => new Set(distinct.map((v) => text(v, f))).size;
  const tries = [base];
  for (let d = base.decimals + 1; d <= 3; d++) tries.push({ ...base, decimals: d, small: Math.max(base.small, d) });
  return tries.find((f) => labels(f) === distinct.length) ?? tries.find((f) => labels(f) >= distinct.length * 0.75) ?? base;
}

