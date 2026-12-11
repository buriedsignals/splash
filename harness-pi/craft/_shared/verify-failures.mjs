// What verify-web's output says failed, read without Chrome (craft/_shared/web.mjs refuses on it).

/** The `failures:` block of verify-web's output (the skipped block lists its items the same way). */
export function failuresBlock(lines) {
  const from = lines.findIndex((l) => /^failures:/.test(l));
  const listed = [];
  if (from >= 0) for (const l of lines.slice(from + 1)) { if (!/^\s+- /.test(l)) break; listed.push(l); }
  return listed;
}

const MOTION = /pixels differ between two idle frames|again restores the landing picture/;
const IDLE = /pixels differ between two idle frames/;
// The checks verify-web judges against the plot's noise floor, which an idle-frame failure has already inflated.
const FLOOR = /against this rectangle's own \d+-pixel noise floor|every value of this parameter paints its own picture/;
/** "phone: chart-gesture-1" — the viewport and control a failure line is about. */
const subject = (l) => l.replace(/^\s+- /, "").split(": ").slice(0, 2).join(": ");

/**
 * Every failure is about motion: two idle frames differ, choosing "rest" does not restore the landing picture, or a
 * check judged against a floor that the same control's idle noise inflated (sealed4 Qwen story 1: 4316 pixels of
 * floor against a 626-pixel repaint, refused as "fix the words").
 */
export function motionOnly(failures) {
  const noisy = new Set(failures.filter((l) => IDLE.test(l)).map(subject));
  return failures.length > 0 && failures.every((l) => MOTION.test(l) || (FLOOR.test(l) && noisy.has(subject(l))));
}

/** The failures that rest on one early frame (two idle frames differ, "rest" does not bring the landing back): idle-picture.mjs measures those again. */
export const idleFailures = (failures) => failures.filter((l) => MOTION.test(l));

/**
 * The refusal for failures a word in beat.mjs can answer. It names them, and only them: listing a known false red
 * beside a real failure (gx-connected-scatter web, Qwen3.5-9B) sent the model to "fix the words" with three failures
 * in view, two of which no word can answer.
 */
export function wordsRefusal(listed, falseReds) {
  const real = listed.filter((l) => !falseReds.includes(l));
  const named = real.map((l) => l.replace(/^\s+- /, "  - ")).join("\n");
  const others = falseReds.length
    ? ` The ${falseReds.length} other failure${falseReds.length > 1 ? "s are" : " is"} a known false red (the typeface probe on a face the page embeds, the restore check's anti-aliasing, or two frames taken before the picture came to rest): change nothing for ${falseReds.length > 1 ? "them" : "it"}.`
    : "";
  return `the page rendered but the chart-web verification failed (${real.length || "see above"}) — fix the words in beat.mjs that ${real.length > 1 ? "these failures name" : "this failure names"}, then render again:\n${named}${others}`;
}

/**
 * The refusal for a verification that failed with no failure listed. A check that ran out of time in Chrome is the
 * page's weight, not its words: sealed2-fr-world-halved drew 17,760 readings and the old refusal sent the model to
 * "fix the words" (2026-11-24).
 */
export function unlistedRefusal(lines, fails, { kind = "chart-web", words = "" } = {}) {
  if (lines.some((l) => /timed out|TimeoutError|protocolTimeout/i.test(l)))
    return `the page rendered but is too heavy for the ${kind} verification to check in time: draw fewer marks — keep the series, rows or places the takeaway names, filter the others out of the beat's data — then render again`;
  return `the page rendered but the ${kind} verification failed (${fails || "see above"}): fix the words in beat.mjs that the failures name${words}, then render again`;
}
