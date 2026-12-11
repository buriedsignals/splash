// The gesture core (craft/gestures/GRAMMAR.md §7): validates a beat's `gestures` against the registry, resolves
// every mark on the rows the beat draws, derives every figure, checks every note's numbers, checks that every
// gesture serves the confirmed takeaway, refuses conflicts and the format's limits. A refusal names the field and
// carries a fix that, applied, moves toward an accepted list — the 12B is told what works, never only what failed.
// Browser-safe: no Node module.
import { BOUND_ABOVE, BOUND_BELOW } from "./bounds.mjs";
import { localNames, placeNamesOf } from "./country-names.mjs";
import { REGION_MEMBERS, regionScopeIn } from "./regions.mjs";
import { NUMBER_WORDS, countWordsIn } from "./number-words.mjs";
import { assertUnitBase } from "./unit-base.mjs";
import { readFigures } from "./figures.mjs";
import { medianForMean, statNamedAt } from "./stat-words.mjs";
import { admissible, FAMILIES, FAMILY_GESTURES, HIDES_THE_WHOLE, VOCABULARY, WEB_RESTING, WHOLE_CHART } from "./gesture-registry.mjs";

export class GestureRefusal extends Error {
  /**
   * @param field   the beat.mjs field to change ("gestures", "gestures[1].note")
   * @param message what is wrong and the value that works
   * @param fix     { remove: i } | { set: { index, field, value } } | { add: { at, gesture } }
   * @param safe    the fix is the drawn reading itself, not a choice: validateGestures applies it and says so
   */
  constructor(field, message, fix, { safe = false } = {}) {
    super(`${field}: ${message}`);
    this.field = field;
    this.fix = fix;
    this.safe = safe;
  }
}

/** The list with one refusal's fix applied. */
export function applyFix(list, fix) {
  // Several steps in order: fold a card into the one before, then drop its gesture.
  if (Array.isArray(fix)) return fix.reduce(applyFix, list);
  const next = structuredClone(list);
  if ("remove" in fix) next.splice(fix.remove, 1);
  else if ("set" in fix) next[fix.set.index] = fix.set.field ? { ...next[fix.set.index], [fix.set.field]: fix.set.value } : fix.set.value;
  else if ("add" in fix) next.splice(fix.add.at, 0, fix.add.gesture);
  return next;
}

// ── names ─────────────────────────────────────────────────────────────────────────────────────────

const fold = (s) => String(s).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function closest(name, rows) {
  const n = fold(name);
  let near;
  let best = Infinity;
  for (const r of rows) {
    const d = distance(n, fold(r.name));
    if (d < best) [best, near] = [d, r.name];
  }
  return near;
}

/** A one-word name written in another case: "ze słońca" names Słońce. Read only in languages that decline their names. */
function inflectedIn(text, name, rows, language) {
  if (!/^(pl|cs|sk|uk|ru|bg|hr|sl|lt|lv|et|fi|hu|el|ro)/i.test(String(language ?? "")) || !/^\p{L}{4,}$/u.test(name)) return false;
  const stem = fold(name).slice(0, Math.max(4, fold(name).length - 2));
  const others = new Set(rows.filter((r) => r.name !== name).map((r) => fold(r.name)));
  return fold(text).split(/[^\p{L}]+/u).some((w) => w.startsWith(stem) && Math.abs(w.length - fold(name).length) <= 2 && !others.has(w));
}

/** Rows named in a text, by whole word, case- and accent-insensitive. */
export function rowsNamedIn(text, rows) {
  const hay = ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  // Trimmed: a name ending in punctuation ("Autres renouv.") left a double space and never matched.
  // A code (EST, ITA) is read only in capitals: the French verb "est" named Estonia (gx-cartogram video, mvq76).
  const code = (n) => /^[A-Z]{2,3}$/.test(n);
  const caps = ` ${String(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const spans = (r) => {
    if (code(String(r.name))) return at(caps, ` ${r.name} `);
    // A country is also named in the page's language: "la Russie" names data.json's "Russia", and data.json's
    // "Indonesia" names a row a French plate renamed "Indonésie".
    return [r.name, ...localNames(r.name), ...placeNamesOf(r.name)].flatMap((n) => at(hay, ` ${fold(n).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `));
  };
  let found = rows.map((r) => ({ name: r.name, spans: spans(r) })).filter((f) => f.spans.length);
  // A text in another script names a Latin-lettered row by its transliteration, within an edit per four letters (an
  // inflection, a doubled letter, a dropped h): the takeaway's Καλαμάτα, Λάρισα and Ελληνικό named no row of Kalamata,
  // Larissa and "Hellinikon (Athens)" (sealed6-gr-summer-maxima, Qwen3.5-9B, 2026-12-10, three refusals).
  if (/[\p{Script=Greek}\p{Script=Cyrillic}]/u.test(String(text))) {
    const words = latinOf(fold(text)).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    const head = (n) => fold(String(n).split(/\s*[(,]/)[0]).replace(/[^a-z0-9]+/g, " ").trim().split(" ")[0] ?? "";
    for (const r of rows) {
      const h = head(r.name);
      // A year is a word too: "2015" is one edit from 2016 to 2019 (sealed6-gr-debt-change, replayed 2026-12-11).
      if (h.length < 4 || /\d/.test(h) || found.some((f) => f.name === r.name)) continue;
      const near = words.some((w) => distance(w, h) <= Math.floor(Math.max(w.length, h.length) / 4));
      if (near) found = [...found, { name: r.name, spans: [[-1, -1]] }];
    }
  }
  // A name read only inside another named row's name is not named: "Papua New Guinea" named "Guinea" too, which was kept
  // in a window of the twelve lowest and drawn accented at its top (sealed4-mo-fewest, Qwen3.5-9B, web, 2026-11-29).
  const inside = (s, f) => found.some((o) => o !== f && o.spans.some((t) => t[1] - t[0] > s[1] - s[0] && t[0] <= s[0] && s[1] <= t[1]));
  return found.filter((f) => f.spans.some((s) => !inside(s, f))).map((f) => f.name);
}

// Greek and Cyrillic in Latin letters, the way a data table spells a place (digraphs first).
const LATIN_DIGRAPHS = [["ου", "ou"], ["αι", "ai"], ["ει", "ei"], ["οι", "oi"], ["μπ", "b"], ["ντ", "nt"], ["γκ", "gk"], ["γγ", "ng"]];
const LATIN_OF = Object.fromEntries(
  [..."αβγδεζηθικλμνξοπρσςτυφχψω"].map((c, i) => [c, ["a", "v", "g", "d", "e", "z", "i", "th", "i", "k", "l", "m", "n", "x", "o", "p", "r", "s", "s", "t", "y", "f", "ch", "ps", "o"][i]])
    .concat([..."абвгдеёжзийклмнопрстуфхцчшщъыьэюя"].map((c, i) => [c, ["a", "b", "v", "g", "d", "e", "e", "zh", "z", "i", "i", "k", "l", "m", "n", "o", "p", "r", "s", "t", "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "", "e", "yu", "ya"][i]])),
);
const latinOf = (t) => LATIN_DIGRAPHS.reduce((s, [g, l]) => s.replaceAll(g, l), t).replace(/./gu, (c) => LATIN_OF[c] ?? c);

/** Every [start, end) where `needle` stands in `hay`. */
function at(hay, needle) {
  const out = [];
  for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + 1)) out.push([i, i + needle.length]);
  return out;
}

// ── numbers ───────────────────────────────────────────────────────────────────────────────────────

// Figures are read by figures.mjs, the one reader every guard shares; the unit may be glued to the figure ("12.29Gt").

/** Every number a text states, with its sign and precision; years and unit bases (100, 1,000, 100,000…) are not figures. */
const COUNT_BEFORE = /(?<![\p{L}])(?:top|next|bottom|first|last|other|the|these|those|les|des|ces|autres|premiers|premières|derniers|dernières)\s+$/iu;
const COUNT_AFTER = /^\s+(?:(?:other|more|further|autres|derniers|dernières|premiers|premières|suivants|suivantes)\s+)?(?:lowest|highest|largest|smallest|biggest|countries|places|regions|states|territories|nations|cities|pays|régions|territoires|villes|états|plus)(?![\p{L}])/iu;

/** True when the figure `n` read in `text` counts places ("next 7 lowest", "7 countries", "les 7 pays"). */
/**
 * The rows a frame must draw however short it is: every row a gesture acts on, and every row the takeaway names. A
 * filter of "the next seven" left a frame of eight with no room for Hong Kong and South Korea, two of the takeaway's
 * three subjects (sealed2-fr-korea-lowest run j, 2026-11-25).
 */
export function keptRows({ gestures, entities = [] }) {
  return new Set([...gestures.flatMap((g) => g.marks ?? []), ...entities]);
}

/**
 * The rows a frame draws beside the rows its gestures act on, when not every row fits: the rows ranked between the
 * kept ones first, then the nearest in rank outside them, so the drawn rows read as one run of the ranking. With no
 * kept row, the largest. Filling with the largest drew Somalia (6.13) among the lowest fertility rates and crushed every
 * bar, while Hong Kong and South Korea, ranked beside Macao, were left out (sealed2-fr-korea-lowest run h, 2026-11-24).
 */
export function fillRows({ rows, keep, capacity }) {
  const room = Math.max(0, capacity - keep.size);
  const others = rows.filter((r) => !keep.has(r.name));
  const bySize = (a, b) => Math.abs(b.value) - Math.abs(a.value);
  if (!keep.size) return others.sort(bySize).slice(0, room);
  const ranked = rows.filter((r) => Number.isFinite(r.value)).sort((a, b) => b.value - a.value);
  const rank = new Map(ranked.map((r, i) => [r.name, i]));
  const kept = ranked.filter((r) => keep.has(r.name)).map((r) => rank.get(r.name));
  const lo = Math.min(...kept);
  const hi = Math.max(...kept);
  const place = (r) => {
    const k = rank.get(r.name);
    if (k === undefined) return [2, Infinity];
    return [k > lo && k < hi ? 0 : 1, Math.min(...kept.map((x) => Math.abs(x - k)))];
  };
  return others
    .map((r) => ({ r, p: place(r) }))
    .sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1] || bySize(a.r, b.r))
    .slice(0, room)
    .map(({ r }) => r);
}

/**
 * Where a window of the rows skips some: one { at, skipped } per drawn row with rows of the full list left out just
 * before it (at 0 when the window starts below the list's first row). Two windows of six, around Japan (20th) and
 * India, were drawn as one run with no break: it read as one ranking, Japan at its top (sealed3-ur-world-map,
 * Qwen3.5-9B, web, 2026-11-27).
 */
export function breaksOf(rows, drawn) {
  const index = new Map(rows.map((r, i) => [r, i]));
  const out = [];
  let last = -1;
  drawn.forEach((r, at) => {
    const i = index.get(r);
    if (i === undefined) return;
    if (i > last + 1) out.push({ at, skipped: i - last - 1 });
    last = i;
  });
  return out;
}

export function countsPlaces(text, n) {
  const before = String(text).slice(Math.max(0, n.index - 12), n.index);
  const after = String(text).slice(n.index + n.raw.length, n.index + n.raw.length + 40);
  return COUNT_AFTER.test(after) || (COUNT_BEFORE.test(before) && /^\s*(?:[:(]|$|\s+\p{L})/u.test(after));
}

/**
 * The count of places a comparison names beside the subject ("the next seven lowest", "les cinq autres pays", "the other
 * 15 countries"), else undefined. A total ("les 213 pays du jeu de données") or an amount ("8 900 autres sites") is not one.
 */
/** The decimals a value is written with (4.06 → 2): a rule at a drawn reading rounded to them stands on that reading. */
const decimalsOf = (v) => (String(v).split(".")[1] ?? "").length;

export function othersCounted(text) {
  const t = String(text ?? "");
  const OTHER = /(?<![\p{L}])(?:next|other|others|further|more|remaining|autres|suivants|suivantes)(?![\p{L}])/iu;
  for (const m of t.matchAll(/[\p{L}]+(?:-[\p{L}]+)*|\d+/gu)) {
    const n = /^\d+$/.test(m[0]) ? Number(m[0]) : NUMBER_WORDS[m[0].toLowerCase()];
    if (!(n > 1) || n > 99) continue;
    const before = t.slice(Math.max(0, m.index - 12), m.index);
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 40);
    const near = OTHER.test(before.split(/\s+/).slice(-2).join(" ")) || OTHER.test(after.trimStart().split(/\s+/)[0] ?? "");
    if (near && countsPlaces(t, { index: m.index, raw: m[0] })) return n;
  }
  return undefined;
}

export function figuresIn(text) {
  const out = [];
  const s = String(text ?? "");
  for (const f of readFigures(s)) {
    const { raw, value, decimals, sign, separator, grouped, decimalMark, index } = f;
    if (Number.isInteger(value) && value >= 1700 && value <= 2100) continue;
    if (value >= 100 && /^10+$/.test(String(value))) continue;
    // A base after "per"/"na"/"pour"… is the unit, not a figure: "o 1,62 łóżka mniej na 10 tys." was refused for its 10.
    if (/(?<![\p{L}])(per|na|pour|par|je|pro|por)\s+$/iu.test(s.slice(Math.max(0, index - 8), index))) continue;
    // A percent sign or word after the figure: it may only be a percentage the gesture draws, never a gap in the unit.
    const percent = /^\s?(%|per ?cent\b|procent|pour ?cent)/i.test(s.slice(f.end));
    // A magnitude suffix glued on ("12B", "4.9bn", "250k"): the figure is read at that power of ten as well. A 12B card
    // wrote "(12B)" for China's 12,289,000,000 tonnes, it was read as 12 against tonnes, and repair appended it again.
    const suffix = s.slice(f.end).match(/^\s?(k|K|M|B|bn|mn|mln|mld|mrd)(?![\p{L}])/u)?.[1];
    const exp = suffix ? ({ k: 3, K: 3, M: 6, mn: 6, mln: 6 })[suffix] ?? 9 : 0;
    out.push({ raw, value, decimals, sign, separator, grouped, decimalMark, index, percent, exp });
  }
  return out;
}

// Units move by thousands (t → Gt) and shares by a hundred (0.54 → 54 %); a factor of ten is no unit: "Śląskie ma 40
// łóżek" passed on a drawn 4.
const SCALES = [0, -3, -6, -9, -12, 3, 6, 9, 12, -2, 2];

// A stated zero only matches a zero: any nonzero figure rounds to "0.0" at a small enough scale, so "0.0 Gt" passed for
// the next five's 11.67 Gt (stress-v, Qwen3.5-9B, 2026-11-13: a format helper divided by 1e9 twice).
const matches = (n, f) =>
  (n.value !== 0 || f === 0) && [f, ...(n.exp ? [f / 10 ** n.exp] : [])].some((x) => Math.abs(n.value - x) <= 0.5 * 10 ** -n.decimals + 1e-9);

// ── bound annotations ─────────────────────────────────────────────────────────────────────────────

// A student never types a number into a gesture's text (plan U6, R4): it names the row and the words, and the kit prints
// the reading. sealed5 put "6%" beside Indonesia's 90 and a typed 0 beside Nevada's gap.
const BOUND_FIELDS = ["note", "card", "title", "limits", "eyebrow", "alt"];
const PLACEHOLDER = /(?<!\$)\{([A-Za-z]+)(?::([^{}]*))?\}/g;
/** A note as a direction's fonts must cover it: a placeholder prints a row's name or digits, never braces. */
export const glyphText = (text) => String(text ?? "").replace(PLACEHOLDER, (_, kind, arg) => `${arg ?? ""} 0123456789`.trim());
// A gap followed, after at most a unit, by a word that says which way it runs.
const DIRECTED_AFTER = /^\s?(?:%|per ?cent\b|pour ?cent\b|procent\b)?\s*(?:[\p{L}.]+\s+){0,2}?(?:larger|bigger|greater|more|higher|above|ahead|over|smaller|less|fewer|lower|below|behind|under|de plus|de moins|plus|moins|mehr|weniger|más|menos|meer|minder)\b/iu;
const PLACEHOLDERS = "{value} (the gesture's row), {value:Row}, {row} (its name), {delta:RowA,RowB} (RowA minus RowB)";
const PERCENT_AFTER = /^\s?(%|per ?cent\b|pour ?cent\b|procent\b)/iu;

/** The nearest drawn names to one that names no row, closest first. */
export function nearestNames(name, rows, k = 3) {
  const n = fold(name);
  return [...new Set(rows.map((r) => String(r.name)))]
    .map((r) => ({ r, d: distance(n, fold(r)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .map((x) => x.r);
}

/** The drawn row a placeholder or mark names: as written, folded, or by the place it names. */
function rowNamed(name, rows) {
  if (typeof name !== "string" || !name.trim()) return undefined;
  // A map's gesture marks its place by code (mark: "NLD") and prints its name (Netherlands).
  const exact = rows.find((r) => r.name === name) ?? rows.find((r) => r.key !== undefined && String(r.key) === name) ?? rows.find((r) => fold(r.name) === fold(name));
  if (exact) return exact.name;
  const named = rowsNamedIn(name, rows);
  if (named.length) return named.length === 1 ? named[0] : undefined;
  // The name without its qualifier: "Ελληνικό" for the row "Ελληνικό (Αθήνα)", when one row only opens with it.
  const opens = rows.filter((r) => fold(String(r.name)).startsWith(`${fold(name)} (`));
  return opens.length === 1 ? opens[0].name : undefined;
}

/** The decimals the beat's own readings carry (up to 3): the precision a printed reading keeps. */
function beatDecimals(rows) {
  const ds = rows.map((r) => r.value).filter(Number.isFinite).map((v) => (/e/i.test(String(v)) ? 3 : (String(v).split(".")[1] ?? "").length));
  return Math.min(3, Math.max(0, ...ds));
}

/**
 * The most decimals a figure of the takeaway writes, years left out; undefined when it writes none. A note prints a
 * reading as the takeaway does: "3,850.5 per cent" came out "3,850.500 %" off the raw table (sealed6-me-water-stress, 12B).
 */
function takeawayDecimals(takeaway) {
  const figures = readFigures(takeaway).filter((f) => !f.glued && !/^(1[7-9]|20)\d\d$/.test(f.digits));
  return figures.length ? Math.max(...figures.map((f) => f.decimals)) : undefined;
}

function printReading(v, { decimals, decimal, group }, signed = false) {
  const [whole, part] = Math.abs(v).toFixed(decimals).split(".");
  const body = (whole.length > 3 ? whole.replace(/\B(?=(\d{3})+$)/g, group) : whole) + (part ? decimal + part : "");
  const zero = Number(Math.abs(v).toFixed(decimals)) === 0;
  return (zero ? "" : v < 0 ? "−" : signed ? "+" : "") + body;
}

const AGAINST = { en: "against", de: "gegenüber", es: "frente a", it: "contro", pt: "contra", nl: "tegenover", pl: "wobec", el: "έναντι" };

/** Every placeholder in a gesture's reader-facing text filled from the drawn rows, or a refusal naming what works. */
export function bindPlaceholders(gestures, rows, claim = {}) {
  if (!Array.isArray(gestures)) return gestures;
  // A hyphen before a figure, not after a letter or a figure (a range, a compound), is the minus sign the bars print:
  // "-43,2 TWh" beside bars signed "−43" (sealed6-pl-mix-change rerun, Qwen3.5-9B, 2026-12-10).
  gestures = gestures.map((g) =>
    g && typeof g.note === "string" ? { ...g, note: g.note.replace(/(^|[^\p{L}\p{N}])-(?=\d)/gu, "$1−") } : g,
  );
  // The worked examples are French, and their "contre" between two figures stayed on Greek pages (2026-12-11).
  const versus = AGAINST[String(claim.language ?? "").toLowerCase().slice(0, 2)];
  if (versus)
    gestures = gestures.map((g) => (g && typeof g.note === "string" ? { ...g, note: g.note.replace(/(?<![\p{L}])contre(?![\p{L}])/gu, versus) } : g));
  // A box draws five figures: a placeholder under "maximum" prints the row's maximum, and its line is a median.
  const boxes = new Map(rows.filter((r) => r.stats).map((r) => [r.name, r.stats]));
  if (boxes.size)
    gestures = gestures.map((g) => (g && typeof g.note === "string" ? { ...g, note: medianForMean(g.note, rows.filter((r) => r.stats)) } : g));
  const valueOf = new Map(rows.map((r) => [r.name, r.value]));
  // The story's language decides the decimal mark; a claim without one takes the mark the takeaway itself writes ("43,2
  // TWh"): 43 kits built the claim without a language, and a Polish waterfall printed "−43.2 TWh" (sealed6-pl-mix-change,
  // Qwen3.5-9B, 2026-12-10).
  const written = readFigures(claim.takeaway).find((f) => !f.glued && f.decimals > 0 && !/^(1[7-9]|20)\d\d$/.test(f.digits));
  const writtenMark = written ? (written.grouped ? written.decimalMark : written.digits.includes(",") ? "," : ".") : undefined;
  const sep = claim.language
    ? /^(fr|de|es|it|pt|nl|pl|cs|sk|sv|da|fi|nb|nn|no|ru|uk|tr|ro|hu|el|ca|hr|sl|bg|lt|lv|et|id)\b/i.test(String(claim.language)) ? "," : "."
    : writtenMark ?? ".";
  const f = { decimals: Math.min(beatDecimals(rows), takeawayDecimals(claim.takeaway) ?? 3), decimal: sep, group: sep === "," ? " " : "," };
  const percent = /%|\bper ?cent\b|\bpour ?cent\b|\bprocent\b/i.test(String(claim.unit ?? ""));
  return gestures.map((g, i) => {
    if (!g || typeof g !== "object") return g;
    let out = g;
    for (const field of BOUND_FIELDS) {
      const text = g[field];
      if (typeof text !== "string" || !text.includes("{")) continue;
      const where = `gestures[${i}].${field}`;
      const own = typeof g.mark === "string" ? g.mark : Array.isArray(g.marks) && typeof g.marks[0] === "string" ? g.marks[0] : undefined;
      const row = (name, written) => {
        const hit = rowNamed(name, rows);
        if (hit !== undefined) return hit;
        if (name === undefined)
          throw new GestureRefusal(where, `${written} has no row to read: give the gesture a mark, or name the row: {value:${rows[0].name}}`, undefined);
        const near = nearestNames(name, rows);
        // {row} and {value} read the gesture's own mark: the fix is the mark, not the placeholder.
        if (!written.includes(name))
          throw new GestureRefusal(where, `${written} reads the gesture's mark "${name}", which no drawn row is called; the closest: ${near.join(", ")} — a value that works: mark: ${JSON.stringify(near[0])}`, undefined);
        throw new GestureRefusal(
          where,
          `${written} names "${name}", which no drawn row is called; the closest: ${near.join(", ")} — a value that works: ${written.replace(name, near[0])}`,
          { set: { index: i, field, value: text.replace(written, written.replace(name, near[0])) } },
        );
      };
      const reading = (name, written) => {
        const v = valueOf.get(name);
        if (!Number.isFinite(v))
          throw new GestureRefusal(where, `${written}: ${name} has no reading in the data, so nothing prints there: name another row, or drop the figure`, undefined);
        return v;
      };
      // A sign written right before a placeholder states its direction: "−{value:Węgiel}" over a fall printed "−−43,2"
      // (sealed6-pl-mix-change, Qwen3.5-9B, 2026-12-10). Agreeing, the reading's own sign is not printed again;
      // disagreeing, the note is refused with the written sign dropped.
      const signed = (printed, at, written) => {
        const mark = text[at - 1];
        // A hyphen after a figure or a word is a range or a compound ("2015-{value}"), not a sign.
        if (!/[−+-]/.test(mark ?? "") || !/^[−+]/.test(printed) || /[\p{L}\p{N}]/u.test(text[at - 2] ?? "")) return printed;
        const fall = printed.startsWith("−");
        if ((mark === "+") === !fall) return printed.slice(1);
        const fixed = text.slice(0, at - 1) + text.slice(at);
        throw new GestureRefusal(where, `writes "${mark}" before ${written}, which reads ${printed}: the sign contradicts the reading — drop the written sign, the reading carries its own — a value that works: ${JSON.stringify(fixed)}`, { set: { index: i, field, value: fixed } });
      };
      const filled = text.replace(PLACEHOLDER, (written, kind, arg, at) => {
        const after = text.slice(at + written.length);
        // {value} or {row} with no row reads the gesture's mark: over several marks that is the first one, which a reveal
        // of every step printed as coal's fall, beside the next gesture's same note (sealed6-pl-mix-change, 2026-12-10).
        if ((kind === "value" || kind === "row") && arg === undefined && Array.isArray(g.marks) && g.marks.length > 1 && typeof g.mark !== "string")
          throw new GestureRefusal(where, `${written} reads one row, and this ${g.do} acts on ${g.marks.length} marks: name the row it means ({${kind}:${g.marks[0]}}) — or drop the figure from this note`, undefined);
        if (kind === "row") return row(arg ?? own, written);
        if (kind === "value") {
          const name = row(arg ?? own, written);
          const read = reading(name, written);
          const v = boxes.get(name)?.[statNamedAt(text, at)] ?? read;
          // A reading the takeaway's precision rounds to nothing keeps the table's ("0.4", not "0").
          const digits = v !== 0 && Number(v.toFixed(f.decimals)) === 0 ? { ...f, decimals: beatDecimals(rows) } : f;
          return signed(printReading(v, digits), text.indexOf(written), written) + (percent && !PERCENT_AFTER.test(after) ? "%" : "");
        }
        if (kind === "delta") {
          const names = String(arg ?? "").split(",").map((x) => x.trim()).filter(Boolean);
          if (names.length !== 2)
            throw new GestureRefusal(where, `${written} needs two rows: write {delta:${own ?? rows[0].name},${rows.find((r) => r.name !== own)?.name ?? rows[0].name}}`, undefined);
          const [a, b] = names.map((n) => reading(row(n, written), written));
          // A word after the gap that already says its direction ("+263.6 larger than", sealed6-ca-electricity-mix,
          // Qwen3.5-9B, 2026-12-09) takes the gap's size; a word saying the other direction is refused further on.
          return signed(printReading(DIRECTED_AFTER.test(after) ? Math.abs(a - b) : a - b, f, !DIRECTED_AFTER.test(after)), at, written);
        }
        throw new GestureRefusal(where, `${written} is no placeholder the kit fills: use ${PLACEHOLDERS}`, undefined);
      });
      // The reading written again beside its placeholder ("διάμεση {value}: 36,4 °C") is printed once.
      const once = filled.replace(/(?<![\d.,])([−+-]?\d+(?:[.,]\d+)*)\s?(?:%|°C)?\s?[:=]\s?\1(?![\d]|[.,]\d)/gu, "$1");
      if (once !== text) out = { ...out, [field]: once };
    }
    return out;
  });
}

// A figure written right after a row's name ("Europe at 31.8%", "Cuba (55.7") states that row's reading, and nothing
// else the gesture draws: sealed2-wp-world-rise (Qwen3.5-9B on Osaurus, 2026-11-26) wrote "Europe at 31.8%, Africa at
// 24.8%" on a compare of their 2025 readings; 31.8 passed as Europe's lead in per cent, and Africa's true 24.8 was
// rewritten as 24.1, its gap below Europe — two false figures beside the end labels "Europe 32.6" and "Africa 24.8".
const NAMED_BETWEEN = /^(?:['’]s)?\s*(?:[(:=,–—-]\s*)?(?:(?:at|is|was|reads|reached|stood at|with|à|a|est|était|avec|de|bei|mit|con|en)\s+)?$/iu;
const NAMED_RELATIVE = /^\s?(?:%|per ?cent\b|pour ?cent\b|procent\b)?\s*(?:pp\b|points?\b|pts?\b|above|below|more|less|higher|lower|ahead|behind|over|under|times\b|fois\b|x\b|×|de plus|de moins)/iu;
function namedReading(g, i, marks, rows, valueOf) {
  if (typeof g.note !== "string" || g.do === "zoom" || g.do === "reference") return;
  const labelled = marks
    .filter((m) => Number.isFinite(valueOf.get(m)) && valueOf.get(m) !== 0)
    .map((m) => { const r = rows.find((x) => x.name === m); return { m, label: String(r?.series ?? r?.name ?? m) }; });
  // Two readings of one series (World's 1990 and 2025) are both "World": its name alone says neither.
  const labels = labelled.filter((l) => labelled.filter((x) => x.label === l.label).length === 1);
  const note = g.note;
  for (const n of figuresIn(note)) {
    const before = note.slice(0, n.index);
    const hit = labels
      .map((l) => ({ ...l, at: before.lastIndexOf(l.label) }))
      .filter((l) => l.at >= 0 && !/\p{L}$/u.test(before.slice(0, l.at)) && NAMED_BETWEEN.test(before.slice(l.at + l.label.length)))
      .sort((a, b) => b.at - a.at)[0];
    if (!hit || NAMED_RELATIVE.test(note.slice(n.index + n.raw.length))) continue;
    const v = valueOf.get(hit.m);
    const off = (k) => Math.abs(Math.log10(Math.abs(n.value) / Math.abs(v * 10 ** k)));
    const k = n.value === 0 ? 0 : SCALES.reduce((a, b) => (off(b) < off(a) ? b : a), 0);
    // A figure at no scale near the reading ("Mazowieckie: 9,1" against 312) is not a misread one: the checks after
    // this one drop it.
    if (matches(n, v * 10 ** k) || !(off(k) < Math.log10(1.5))) continue;
    // The row's reading stated elsewhere in the note: the figure beside its name is another row's, listed
    // ("Europe still leads Africa: 32.6% and 24.8%").
    if (figuresIn(note).some((x) => x.index !== n.index && matches(x, v * 10 ** k))) continue;
    const said = formatLike(n, v * 10 ** k);
    // The kit prints the reading itself where the note's scale and precision are the rows' own (plan U6): the
    // placeholder, not a figure. A figure written at another precision ("80.0 %" on whole rows) keeps it.
    const fixed = note.slice(0, n.index) + (k === 0 && n.decimals === beatDecimals(rows) ? `{value:${hit.m}}` : said) + note.slice(n.index + n.raw.length);
    throw new GestureRefusal(`gestures[${i}].note`, `states ${n.raw} beside ${hit.label}, but ${hit.label} reads ${said} here: write "${fixed}"`, {
      set: { index: i, field: "note", value: fixed },
    }, { safe: true });
  }
}

/** A gesture's value as a refusal says it: a missing one is named missing, never printed as "undefined". */
export function valueSaid(v) {
  return v == null || v === "" ? "the missing value" : String(v);
}

export function formatLike(n, f) {
  const [whole, part] = Math.abs(f).toFixed(n.decimals).split(".");
  const body = n.grouped
    ? whole.replace(/\B(?=(\d{3})+$)/g, n.separator) + (part ? (n.decimalMark ?? (n.separator === "," ? "." : ",")) + part : "")
    : part ? whole + n.separator + part : whole;
  const sign = f < 0 ? (n.sign === "\u2212" ? "\u2212" : "-") : n.sign === "+" ? "+" : "";
  return sign + body;
}

/** The words that run a compare's gap up or down from its subject, in the stories' languages. */
const MORE = /\b(more|higher|greater|larger|above|bigger|więcej|wyższ\p{L}*|większ\p{L}*|plus|mehr|höher|mais|maior|más|mayor)\b/iu;
const LESS = /\b(less|fewer|lower|smaller|below|mniej|niższ\p{L}*|mniejsz\p{L}*|moins|weniger|niedriger|menos|menor)\b/iu;

/**
 * The figures a text states as a gap: followed, before any comma or stop, by "more"/"less" (or their forms), and
 * not by "times" or "than twice". A 12B card said China's 12,289 was "12,289 more than the 11,652 from the next five":
 * every figure true, the sentence false.
 */
export function gapFigures(text) {
  const t = String(text ?? "");
  return figuresIn(t).filter((n) => {
    if (n.percent) return false;
    const after = t.slice(n.index + n.raw.length);
    const m = after.match(new RegExp(`^([^\\d.;,:]{0,30}?)(${MORE.source}|${LESS.source})([^.;]{0,24})`, "iu"));
    if (!m) return false;
    if (/(×|\btimes\b|\brazy\b|\bfois\b|\bmal\b|\bvezes\b|\bveces\b)/iu.test(m[1])) return false;
    return !/^\s*(than|niż|que|als|do que)\s+(twice|double|triple|half|dwa razy|deux fois|doppelt|\d+([.,]\d+)?\s*(×|times|razy|fois|mal|vezes|veces))/iu.test(m[m.length - 1]);
  });
}

const GAP_LABEL = /gap|écart|différence|difference|differ|różnic|diferen|unterschied|abstand|differenz|verschil|διαφορ/iu;

/**
 * The text with each labelled figure its own row's: a compare of two rows that writes "label: figure" twice reads as the
 * two readings. "Spadek z węgla: 62,7, wzrost ze słońca: 19,5" printed the gap between the steps as coal's fall, 43,2
 * (sealed6-pl-mix-change, 12B, 2026-12-11). Undefined when nothing is wrong.
 */
export function labelledReadings(text, figures, scale = 0) {
  const t = String(text ?? "");
  const labelled = figuresIn(t).map((n) => ({ n, label: (t.slice(0, n.index).match(/([^:,;.]*):\s*$/u) ?? [])[1] })).filter((x) => x.label !== undefined);
  if (figures.length !== 2 || labelled.length !== 2 || figuresIn(t).length !== 2 || labelled.some((x) => GAP_LABEL.test(x.label) || x.n.percent)) return undefined;
  const of = labelled.map((x) => figures.findIndex((f) => matches(x.n, Math.abs(f) * 10 ** scale) || matches(x.n, f * 10 ** scale)));
  const wrong = of.indexOf(-1);
  if (wrong < 0 || of[1 - wrong] < 0) return undefined;
  const gap = Math.abs(figures[0] - figures[1]) * 10 ** scale;
  const { n } = labelled[wrong];
  if (!matches(n, gap)) return undefined;
  const own = Math.abs(figures[1 - of[1 - wrong]]) * 10 ** scale;
  return { raw: n.raw, own: formatLike(n, own), fixed: t.slice(0, n.index) + formatLike(n, own) + t.slice(n.index + n.raw.length) };
}

/** A span of years in words, and how a page in that language writes one in figures. */
const YEARS_IN = { en: "years", fr: "ans", de: "Jahren", es: "años", pt: "anos", it: "anni", nl: "jaar", pl: "lat", el: "χρόνια" };
const SPANS = [
  [/(?<!\p{L})(?:(?:a|an|one|une|un|einem|einer|una|um|uma|een|jedną)\s+)?(?:decade|décennie|jahrzehnt|década|decennio|decennium|dekad\p{L}*|δεκαετία)(?!\p{L})/iu, 10],
  [/(?<!\p{L})(?:quinzaine d['’]années|quindicennio|δεκαπενταετία)(?!\p{L})/iu, 15],
  [/(?<!\p{L})(?:two decades|deux décennies|zwei jahrzehnten|dos décadas|duas décadas|due decenni|twee decennia|dwie dekady|ventennio|εικοσαετία)(?!\p{L})/iu, 20],
  [/(?<!\p{L})(?:quinquennat|quinquennio|quinquenio|quinquénio|πενταετία)(?!\p{L})/iu, 5],
];

/**
 * The text with the span its two years make: "Σε δεκαπενταετία" stood over 2015 and 2025, ten years
 * (sealed6-gr-debt-change, Qwen3.5-9B, 2026-12-11). Undefined when the marks are not two years or the span holds.
 */
export function spanOfYears(text, marks, language) {
  const t = String(text ?? "");
  if (marks.length !== 2 || !marks.every((m) => /^(1[5-9]|20)\d\d$/.test(String(m)))) return undefined;
  const span = Math.abs(marks[1] - marks[0]);
  for (const [word, years] of [...SPANS].reverse()) {
    const said = t.match(word);
    if (!said) continue;
    if (years === span) return undefined;
    const unit = YEARS_IN[String(language ?? "en").toLowerCase().slice(0, 2)] ?? YEARS_IN.en;
    return { raw: said[0], own: `${span} ${unit}`, fixed: t.replace(said[0], `${span} ${unit}`) };
  }
  return undefined;
}

/** "twice", "three times", "half" — a ratio a compare note states in words. */
const RATIO_WORDS = [
  [/\b(twice|double|two times)\b/i, 2],
  [/\b(three times|triple|thrice)\b/i, 3],
  [/\bfour times\b/i, 4],
  [/\bfive times\b/i, 5],
  [/\bhalf\b/i, 0.5],
];

/** Rank words a note may state about its row (English). The probe saw "Highest rate (205)" on the second row. */
// Superlatives and ordinals in the stories' languages (comparatives such as "maior que" are left out): "Najwięcej
// łóżek" sat on a per-resident value where its row is third.
const word = (alternatives) => new RegExp(`(?<![\\p{L}])(${alternatives})(?![\\p{L}])`, "iu");
const RANK_WORDS = [
  [word("highest|largest|biggest|greatest|warmest|hottest|most|najcieplejsz\\p{L}*|najgorętsz\\p{L}*|le plus chaud|la plus chaude|wärmst\\p{L}*|heißest\\p{L}*|más caluros\\p{L}*|mais quente|top|first|najwięcej|największ\\p{L}*|najwyższ\\p{L}*|pierwsz\\p{L}*|le plus (?:élevé|grand|haut|gros|fort)|la plus (?:élevée|grande|haute|grosse|forte)|premier|première|o maior|a maior|primeir\\p{L}*|höchst\\p{L}*|größt\\p{L}*|meisten|el mayor|la mayor|primer\\p{L}*"), (rank, n) => rank === 1, "the highest"],
  [word("lowest|smallest|least|fewest|coldest|coolest|najzimniejsz\\p{L}*|le plus froid|la plus froide|kältest\\p{L}*|más frí\\p{L}*|mais fri\\p{L}*|bottom|last|najmniej|najmniejsz\\p{L}*|najniższ\\p{L}*|ostatni\\p{L}*|le moins|la moins|le plus (?:faible|bas|petit)|la plus (?:faible|basse|petite)|dernier|dernière|o menor|a menor|últim\\p{L}*|niedrigst\\p{L}*|kleinst\\p{L}*|wenigsten|letzt\\p{L}*|el menor|la menor"), (rank, n) => rank === n, "the lowest"],
  [word("second|drug\\p{L}*|deuxième|segund\\p{L}*|zweit\\p{L}*"), (rank) => rank === 2, "second"],
  [word("third|trzeci\\p{L}*|troisième|terceir\\p{L}*|tercer\\p{L}*|dritt\\p{L}*"), (rank) => rank === 3, "third"],
  [word("fourth|czwart\\p{L}*|quatrième|quart\\p{L}*|viert\\p{L}*"), (rank) => rank === 4, "fourth"],
];

/**
 * An ordinal before a rank word ranks from that end: "second lowest" is the row second from the bottom
 * (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26: refused as calling Hungary, 40th of 41, the lowest).
 */
const ORDINALS = { second: 2, third: 3, fourth: 4, "deuxième": 2, "troisième": 3, "quatrième": 4 };
const COMPOUND = new RegExp(`(?<![\\p{L}])(${Object.keys(ORDINALS).join("|")})[\\s-]+(?:(?:le|la)\\s+plus\\s+|(?:from|to)[\\s-]+(?:the[\\s-]+)?)?(highest|largest|biggest|greatest|most|lowest|smallest|least|fewest|bottom|last|top|élevée?|grande?|faible|basse?|petite?)(?![\\p{L}])`, "iu");
export function compoundRank(text) {
  const m = String(text ?? "").match(COMPOUND);
  if (!m) return undefined;
  return { k: ORDINALS[m[1].toLowerCase()], low: /^(lowest|smallest|least|fewest|bottom|last|faible|basse?|petite?)$/i.test(m[2]), raw: m[0] };
}

/**
 * The rows a note's region holds, when it names one and every row carries an ISO3 key: Europe as a reader names it is
 * M49's Europe with the Union's members (Cyprus, which M49 files under Asia). Every row when the note names no region,
 * when the rows carry no code, or when the mark is not inside it.
 */
function rowsInRegionOf(text, rows, mark) {
  const scope = regionScopeIn(text);
  if (!scope?.members || !rows.every((r) => typeof r.key === "string")) return rows;
  const members = scope.name === "Europe" ? new Set([...scope.members, ...REGION_MEMBERS["European Union"]]) : scope.members;
  const inside = rows.filter((r) => members.has(r.key));
  return inside.length > 1 && inside.some((r) => r.name === mark) ? inside : rows;
}

/** The text ranks a place first or last among all the others ("the lowest … in Europe", "le plus élevé"). */
export const ranksAgainstAll = (text) => RANK_WORDS.slice(0, 2).some(([re]) => re.test(String(text ?? "")));

/** A measure per resident, per capita or per 1,000…: its rows do not add up to a whole. */
const SHARE = /%|per ?cent|pour ?cent|procent|\bshares?\b|\bproportion|\bone (?:\p{L}+ )?in (?:\d+|ten|five|four|three|two)\b|odsetek|pourcentage|\bpart\b|anteil/iu;
const RATE = /(?<![\p{L}])(per|pour|par|na|pro|je|por)(?![\p{L}])\s+(\d[\d ,.\u00a0]*\s*)?(resident|inhabitant|capita|person|people|head|habitant|mieszkań|einwohner|kopf|habitante|wom[ae]n|femme|kobiet|frau|mujer|mulher|child|enfant|household|ménage|\d)|per capita|przeliczeniu|par habitant|pro kopf|\brates?\b|\btaux\b|wskaźnik/iu;

// ── the core ──────────────────────────────────────────────────────────────────────────────────────

/**
 * @param gestures the beat's list
 * @param rows     the rows the beat draws: [{ name, value }], values in the unit the plate prints
 * @param rows     the family's MARKS: [{ name, value, key?, series? }] — a bar is { name: "Lisboa", value }, a line point is
 *                 { name: "2015 · Lisboa", value, key: "2015", series: "Lisboa" }; a gesture may name a mark, a key or a series
 * @param family   a FAMILIES id ("length", "time", …)
 * @param hooks    the family kit's own checks: figures(g, ctx) → extra figures the gesture draws (a crossing, a slope),
 *                 refuse(g, ctx) → throws a GestureRefusal for a family-specific conflict; ctx = { marks, of, valueOf, rows };
 *                 shape(g, ctx) → the same, run before the core's own shape checks; ctx = { marks, of, index, rows }
 * @param format   static | web | video | scrolly
 * @param claim    { takeaway, subject?, comparison?, entity?, versus?, facts? } from STORYBOARD.md; facts maps a row's name
 *                 to every number data.json holds for it (guards.mjs rowFacts), figures a note may state beside the drawn one
 * @returns        { gestures: [{ ...gesture, marks, figures }], whole, entities }
 */
/**
 * The gesture core. A refusal whose fix is the drawn reading itself (a figure the bracket draws otherwise, a unit
 * written twice, a fourth video gesture) is applied here and printed as a NOTE: the 2026-11-21 repair replay had the
 * professor copy "a value that works" for 9 of 63 repairs, a turn the code can take (Tom: code before model). A
 * refusal that is a choice (which row, which words) still reaches the beat.
 */
let strict = false;
/** Whether refusals reach the caller unapplied (inside strictly): a kit's own staging loop honours it too. */
export const isStrict = () => strict;
/** Runs fn with every refusal reaching the caller, the safe ones too: how a test reads the fix a refusal carries. */
export function strictly(fn) {
  const was = strict;
  strict = true;
  try {
    return fn();
  } finally {
    strict = was;
  }
}

// A render validates its gestures once per format step: each applied repair is printed once per process.
const noted = new Set();
/**
 * Where a mark's name stands in a text: the first time it is written whole, and not as part of a longer mark's name.
 * "Sudan" is not written in "South Sudan: 5.4%" (a world electricity map, 12B, 2026-11-29: South Sudan's 5.4 was
 * read as Sudan's, and the model was told to print Sudan's 66.0 after South Sudan).
 */
function nameAt(text, name, names) {
  const longer = names.filter((o) => o !== name && o.includes(name));
  const letter = /[\p{L}\p{N}]/u;
  for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1)) {
    if (letter.test(text[i - 1] ?? "") || letter.test(text[i + name.length] ?? "")) continue;
    const inside = longer.some((o) => {
      for (let at = o.indexOf(name); at >= 0; at = o.indexOf(name, at + 1)) if (text.startsWith(o, i - at)) return true;
      return false;
    });
    if (!inside) return i;
  }
  return -1;
}

export function validateGestures(input) {
  let gestures = input.gestures;
  // A refusal after a safe fix names indices of the fixed list: its fix carries the applied ones first, so a kit's
  // repair loop, which holds the beat's own list, lands on the same gesture (sealed2-fr-korea-lowest run i: a dropped
  // repeat shifted the pull-back to gestures[1], and the loop dropped the note of the repeat, twelve times).
  const applied = [];
  for (let step = 0; ; step++) {
    try {
      return validateOnce({ ...input, gestures });
    } catch (error) {
      if (!(error instanceof GestureRefusal)) throw error;
      if (strict || !error.safe || step >= 8 || !Array.isArray(gestures)) {
        if (applied.length && error.fix) error.fix = [...applied, error.fix];
        throw error;
      }
      const note = `NOTE — ${error.message.replace(/: write "[^"]*"$/, "")} — the harness applied it`;
      if (!noted.has(note)) console.log(note);
      noted.add(note);
      applied.push(error.fix);
      gestures = applyFix(gestures, error.fix);
    }
  }
}

/** Rows that are each a share of their own base (people online in each country): percentages that sum past 100 %. */
export function ownSharesOf(rows, claim = {}) {
  return rows.length > 1 && rows.every((r) => r.value >= 0 && r.value <= 100) && rows.reduce((t, r) => t + r.value, 0) > 100.5
    && SHARE.test([claim.takeaway, claim.subject, claim.unit].filter(Boolean).join(" "));
}

/**
 * True when the rows are parts of one whole, so a row's share of their sum means something: not a family whose values do
 * not add up, not shares each of its own base, not a rate. The web bar kit's default detail printed "share of total" over
 * mobile subscriptions per 100 people (sealed4-mo-fewest, 12B, 2026-11-29).
 */
export function partsOfWhole({ rows, claim = {}, family = "length" }) {
  if (FAMILIES[family]?.additive === false || ownSharesOf(rows, claim)) return false;
  return Boolean(FAMILIES[family]?.counts) || !RATE.test([claim.takeaway, claim.subject, claim.unit].filter(Boolean).join(" "));
}

function validateOnce({ gestures, rows, family, format, claim, hooks = {} }) {
  if (!rows?.length) throw new Error("the beat draws no row, so no gesture can name one: check the readings beat.mjs passes (names and values)");
  assertUnitBase(claim?.takeaway, claim?.unit, rows.map((r) => r.value));
  const additive = FAMILIES[family]?.additive !== false;
  // Shares each of its own base (people online in each country) are not parts of one whole: rows that are all
  // percentages and sum past 100 % add up to nothing. A bracket noted "796.3%" for eight countries' shares online
  // (sealed-itu-least-connected, 12B, 2026-11-23) and was offered its own note as the fix, three times.
  const ownShares = additive && ownSharesOf(rows, claim);
  // Parts of one whole (a stack's cells for one country: "France · Gaz") do add: they share a key, group or series.
  const oneWholeOf = (ms) => ["key", "group", "series"].some((k) => ms.every((m) => {
    const r = rows.find((x) => x.name === m) ?? {}, r0 = rows.find((x) => x.name === ms[0]) ?? {};
    return r[k] !== undefined && String(r[k]) === String(r0[k]);
  }));
  // A sum of shares stated as their range: the words that call it a sum go with it (sealed2-wp-rwanda-top, 12B,
  // 2026-11-25: "The next nine countries combined: 45.5–55.7 %").
  const SUM_WORDS = /\s*(?<![\p{L}])(combined|together|altogether|in total|total|in all|cumul\p{L}*|ensemble|au total|zusammen|insgesamt|łącznie|razem)(?![\p{L}])/giu;
  const asRange = (note, n, marks) => {
    const vs = marks.map((m) => rows.find((r) => r.name === m)?.value).filter(Number.isFinite);
    const range = `${formatLike(n, Math.min(...vs))}\u2013${formatLike(n, Math.max(...vs))}`;
    return (note.slice(0, n.index).replace(SUM_WORDS, "") + range + note.slice(n.index + n.raw.length).replace(SUM_WORDS, "")).replace(/\s+([:,.])/g, "$1");
  };
  // An empty note is no note: told to drop a note, a 12B wrote note: "" and was refused for it three times over.
  // A note is one line of type: told its note was too wide, a 12B broke it with newlines, and every family then refused
  // U+000A for 25 turns (gx-beeswarm video, mvg89).
  if (Array.isArray(gestures))
    gestures = gestures.map((g) => (g && typeof g.note === "string" ? { ...g, note: g.note.replace(/[ \t\r\n]+/g, " ").trim() } : g));
  if (Array.isArray(gestures))
    gestures = gestures.map((g) => (g && typeof g.note === "string" && !g.note.trim() ? Object.fromEntries(Object.entries(g).filter(([k]) => k !== "note")) : g));
  gestures = bindPlaceholders(gestures, rows, claim);
  const allowed = admissible(family, format).map((a) => a.do);
  if (!Array.isArray(gestures) || !gestures.length)
    throw new GestureRefusal("gestures", `give a list of gestures, in story order, from: ${allowed.join(", ")}`, {
      add: { at: 0, gesture: { do: "highlight", mark: rows[0]?.name } },
    });
  const whole = rows.reduce((s, r) => s + r.value, 0);
  const valueOf = new Map(rows.map((r) => [r.name, r.value]));
  // The decimals the plate's notes print a drawn reading at, across every note: two highlights read "Iceland: 46%" and
  // "Finland: 45.5%" on one line (sealed2-wp-europe-map seeded, 12B, 2026-11-26).
  const values = rows.map((r) => r.value).filter(Number.isFinite);
  const notedReadings = (Array.isArray(gestures) ? gestures : [])
    .flatMap((g) => (typeof g?.note === "string" ? figuresIn(g.note) : []))
    .filter((n) => !n.exp && n.decimals && !n.grouped && values.some((v) => Math.abs(n.value - v) <= 0.5 * 10 ** -n.decimals + 1e-9));
  const notedDecimals = Math.max(0, ...notedReadings.map((n) => n.decimals));
  const notedMark = notedReadings.find((n) => n.decimals === notedDecimals)?.separator;
  const rankOf = new Map([...rows].sort((a, b) => b.value - a.value).map((r, i) => [r.name, i + 1]));
  // A takeaway may name a mark, or a series / key / group that holds marks ("Nuclear", "Lisboa" for its whole line).
  const claimText = `${claim.takeaway ?? ""} ${claim.subject ?? ""} ${claim.comparison ?? ""} ${[claim.entity, claim.versus].filter(Boolean).join(" ")}`;
  const holders = [...new Set(rows.flatMap((r) => [r.series, r.key, r.group].filter((v) => v !== undefined).map(String)))]
    .filter((name) => !/^[\d\s.,:–—\-+/%]+$/.test(name))
    .map((name) => ({ name }));
  const namedHolders = new Set(rowsNamedIn(claimText, holders).map(fold));
  const entities = new Set([
    ...rowsNamedIn(`${claim.takeaway ?? ""} ${claim.subject ?? ""} ${claim.comparison ?? ""}`, rows),
    ...[claim.entity, claim.versus].filter(Boolean).flatMap((e) => rowsNamedIn(e, rows)),
    ...rows.filter((r) => [r.series, r.key, r.group].some((v) => v !== undefined && namedHolders.has(fold(String(v))))).map((r) => r.name),
  ]);
  const takeawayFigures = figuresIn(claim.takeaway).map((n) => n.value);
  // The row the takeaway is about: the recorded claim entity, else the drawn row the takeaway names first. It always
  // carries the accent; a highlight on another row rings it instead (two highlights once left the subject grey).
  // By whole word: a row coded "ITA" once matched "habITAnts" and took the accent.
  const at = (name) => {
    const code = /^[A-Z]{2,3}$/.test(name);
    const hay = ` ${(code ? String(claim.takeaway ?? "") : fold(claim.takeaway ?? "")).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
    const i = hay.indexOf(` ${code ? name : fold(name).replace(/[^\p{L}\p{N}]+/gu, " ")} `);
    return i < 0 ? -1 : i;
  };
  // Then the storyboard's own subject, when it names one drawn row: a takeaway may name the row compared against first
  // ("… un seul a doublé la France", subject "La Finlande": France took the accent in web, video and scrolly).
  const ofSubject = rowsNamedIn(claim.subject ?? "", rows);
  // A comparison counting the places beside the subject needs them drawn: "The next seven lowest" under three subjects
  // was sliced to the seven lowest in all, and four of the seven compared rows were missing (sealed2-fr-korea-lowest,
  // 2026-11-26). Only when data.json holds that many names: the beat cannot add rows the data lacks.
  const others = othersCounted(claim.comparison);
  const wanted = others && Math.max(1, ofSubject.length) + others;
  const factNames = Object.keys(claim.facts ?? {}).length;
  if (wanted && rows.length < wanted && (!claim.facts || factNames >= wanted))
    throw new Error(`rows: the comparison "${claim.comparison}" counts ${others} places beside the subject, and rows holds ${rows.length}: keep at least ${wanted} rows (the subject and the ${others} compared), filtering data.json to that many`);
  // A subject naming several drawn rows that the takeaway counts is a set: no one of them is the subject, and each
  // highlight accents its own row ("Six countries …", subject "Rwanda, Cuba, … and the United Arab Emirates" left
  // Cuba accented on every card, Bolivia's included). "Ukraine and Malta, the two lowest" under a takeaway about
  // Ukraine counts nothing: Ukraine stays the subject.
  const counted = [...countWordsIn(claim.takeaway ?? ""), ...figuresIn(claim.takeaway ?? "").map((n) => n.value)];
  // Or that the takeaway names as one list, its names apart only by commas and "and" ("Macao, Hong Kong and South
  // Korea had the lowest …", sealed2-fr-korea-lowest 2026-11-26: Macao took the accent and Hong Kong stayed grey).
  const asList = () => {
    const spots = ofSubject.map((name) => ({ i: at(name), len: fold(name).replace(/[^\p{L}\p{N}]+/gu, " ").length + 1 })).sort((a, b) => a.i - b.i);
    if (spots.some((s) => s.i < 0)) return false;
    const hay = ` ${fold(claim.takeaway ?? "").replace(/[^\p{L}\p{N}]+/gu, " ")} `;
    return spots.slice(1).every((s, k) => /^\s*(?:(?:and|et|y|e|und|og|en)\s+)?$/.test(hay.slice(spots[k].i + spots[k].len, s.i + 1)));
  };
  // Or that the storyboard's subject names as one list, each name the takeaway states too ("Japan and India" over "In
  // 2025 Japan was 92.3 per cent urban and India 35.7 per cent", sealed3-ur-world-map, Qwen3.5-9B, 2026-11-27: Japan
  // took the accent and India, whose figure the title prints, stayed grey). A subject naming a row the takeaway does
  // not ("Ukraine and Malta" over a takeaway about Ukraine) keeps its one subject, and so does a takeaway that orders
  // them ("Macao had the lowest rate, followed by Hong Kong"): the first it ranks is the subject.
  const subjectList = () => {
    if (ofSubject.some((name) => at(name) < 0)) return false;
    const takeaway = String(claim.takeaway ?? "");
    if (RANK_WORDS.some(([re]) => re.test(takeaway)) || /\b(?:followed by|ahead of|behind|suivie? (?:de|par)|devant|derrière)\b/iu.test(takeaway)) return false;
    let rest = ` ${fold(claim.subject ?? "").replace(/[^\p{L}\p{N}]+/gu, " ")} `;
    for (const name of [...ofSubject].sort((a, b) => b.length - a.length)) rest = rest.replace(` ${fold(name).replace(/[^\p{L}\p{N}]+/gu, " ")} `, " ");
    return /^\s*(?:(?:and|et|y|e|und|og|en)\s*)*$/.test(rest);
  };
  const isSet = ofSubject.length > 1 && (counted.includes(ofSubject.length) || asList() || subjectList());
  const subject = rowsNamedIn(claim.entity ?? "", rows)[0] ?? (ofSubject.length === 1 ? ofSubject[0] : undefined) ?? (isSet ? undefined : rows.map((r) => r.name).filter((n) => at(n) >= 0).sort((a, b) => at(a) - at(b))[0]);
  // Every figure the drawn rows hold: each value, the whole, and every run of rows in rank order added up (the next
  // five, the top three). A stated figure among these that a gesture does not draw belongs to other rows: swapping it
  // for the gesture's nearest figure printed China's 12,289,037,000 as "the next five together".
  const ranked = [...rows].sort((a, b) => b.value - a.value).slice(0, 30).map((r) => r.value);
  const dataFigures = [whole, ...rows.map((r) => r.value)];
  if (additive) for (let i = 0; i < ranked.length; i++) for (let j = i + 2, run = ranked[i]; j <= ranked.length; j++) dataFigures.push((run += ranked[j - 1]));

  const resolve = (name, i, field) => {
    if (valueOf.has(name)) return name;
    // An object in a name's place printed as "[object Object]", and the nearest name to THAT text (gx-marimekko video,
    // 12B, 2026-11-18: "France · Solar") is a guess about nothing the beat said.
    if (typeof name !== "string" && typeof name !== "number")
      throw new GestureRefusal(
        `gestures[${i}].${field}`,
        `${JSON.stringify(name)?.slice(0, 120) ?? String(name)} is not a row's name: write each mark as the drawn row's name, one string, e.g. "${rows[0]?.name}"`,
        { set: { index: i, field: field.replace(/\[\d+\]$/, ""), value: undefined } },
      );
    const folded = rows.find((r) => fold(r.name) === fold(name));
    if (folded) return folded.name;
    // One drawn row holds every word of the name, its article dropped ("L'Inde" → "1990 · Inde", gx-bump web, 2026-11-21
    // replay): that row is the one meant, and the professor only copied it. Two or more is a choice the beat makes.
    const words = (t) => fold(t).replace(/^(?:l'|d'|the |le |la |les |el |il |der |die |das )/, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const wanted = typeof name === "string" ? words(name) : [];
    const holding = wanted.length ? rows.filter((r) => wanted.every((w) => words(String(r.name)).includes(w))) : [];
    if (holding.length === 1) {
      console.log(`NOTE — gestures[${i}].${field}: "${name}" is drawn as "${holding[0].name}", the one row holding its words`);
      return holding[0].name;
    }
    // A reading on a series no drawn point belongs to is a beat.mjs defect, not a name to correct: Qwen filtered the
    // English entity column on "Italie" and kept no point, and the fix "2023 · France" led to "the compare names the same
    // row twice", three times (sealed2-fr-france-italie, 2026-11-26). A misspelt series still takes the closest one.
    const drawnSeries = [...new Set(rows.map((r) => r.series).filter((x) => x !== undefined))];
    const ofSeries = typeof name === "string" && drawnSeries.length ? name.split(" · ").at(-1) : undefined;
    if (ofSeries && name.includes(" · ") && !drawnSeries.some((x) => distance(fold(x), fold(ofSeries)) <= 2))
      throw new Error(
        `gestures[${i}].${field}: "${name}" — no drawn point belongs to the series "${ofSeries}"; the beat's points carry only ${drawnSeries.join(", ")}. ` +
          `Fix the code in beat.mjs that builds ${ofSeries}'s points: it kept none — compare its filter with data.json's values (a name spelt another way, a column in another language)`,
      );
    // A place the plate does not draw, named alone, is a gesture on nothing: it goes, rather than move to the closest place.
    if (field === "mark" && hooks.leftOut?.(name))
      throw new GestureRefusal(`gestures[${i}].mark`, `"${name}" is a row the plate does not draw: the ${gestures[i]?.do ?? "gesture"} acts on nothing`, { remove: i }, { safe: true });
    // A family may know why a name has no mark (a sankey's zero flow) and which drawn marks stand nearest in meaning.
    const why = typeof name === "string" ? hooks.undrawn?.(name) : null;
    const pool = why?.pool?.length ? rows.filter((r) => why.pool.includes(r.name)) : [];
    const best = closest(name, pool.length ? pool : rows);
    const said = why ? `"${name}" is not a drawn row: ${why.reason} — a drawn row that works: "${best}"` : `"${name}" is not a drawn row; the closest is "${best}"`;
    throw new GestureRefusal(`gestures[${i}].${field}`, said, {
      set: { index: i, field: field.replace(/\[\d+\]$/, ""), value: field.endsWith("]") ? undefined : best },
    });
  };

  // Several rows written as one string ("United States,India,Russia,Japan,Indonesia", a 12B China scrolly) are those
  // rows: the fix offered was the closest single row, "United States", and every later fix followed it into falsehood.
  // A string that is itself a row's name (one with a comma in it) stays one row.
  const named = (name) => valueOf.has(name) || rows.some((r) => fold(r.name) === fold(name));
  // A key or a series names every mark it holds: "Lisboa" is the whole line of a time series, "2015" every mark at 2015.
  const grouped = (name) => {
    if (typeof name !== "string" || named(name)) return null;
    const of = rows.filter((r) => (r.series !== undefined && fold(r.series) === fold(name)) || (r.key !== undefined && fold(String(r.key)) === fold(name)));
    return of.length ? of.map((r) => r.name) : null;
  };
  // A mark written as an object ({ t: 1988 }, { name: "…" }, a 12B area run) names the same thing as its string.
  // A name the 12B wrapped in its own quotes (`"${p.t} · ${p.series}"` in a template) is the name inside them.
  const unquoted = (m) => (typeof m === "string" ? m.replace(/^\s*["'«“](.*)["'»”]\s*$/s, "$1") : m);
  const asName = (m) => unquoted(m && typeof m === "object" && !Array.isArray(m) ? String(m.name ?? m.key ?? m.t ?? m.series ?? "") : typeof m === "number" ? String(m) : m);
  const listed = (value) => {
    value = asName(value);
    if (typeof value !== "string" || named(value)) return null;
    const whole = grouped(value);
    if (whole) return whole;
    const parts = value.split(/\s*(?:,|;|&|\band\b|\bet\b|\bund\b|\bi\b|\be\b|\by\b)\s*/i).filter(Boolean);
    return parts.length > 1 && parts.every((p) => named(p) || grouped(p)) ? parts.flatMap((p) => grouped(p) ?? [p]) : null;
  };
  const out = [];
  const seen = new Map();
  let compared = false;
  let rescaled = false;
  const noted = new Set();

  gestures.forEach((g, i) => {
    // A list nested in marks (marks: [china.name, five.map((r) => r.name)], Qwen3.5-9B, stress-v 2026-11-13) was read
    // as one row named "United States,India,…". After a comparison's subject it is what the subject is compared with;
    // anywhere else it is more marks.
    if (Array.isArray(g?.marks) && g.marks.some(Array.isArray)) {
      const [first, ...rest] = g.marks;
      g = g.do === "compare" && g.of === undefined && !Array.isArray(first) && rest.length && rest.every(Array.isArray)
        ? { ...g, marks: [first], of: rest.flat(Infinity) }
        : { ...g, marks: g.marks.flat(Infinity) };
    }
    // vocabulary, family, format
    if (!allowed.includes(g?.do)) {
      const known = g?.do in VOCABULARY;
      throw new GestureRefusal(
        `gestures[${i}].do`,
        `${known ? `"${g.do}" is not available for the ${family} family` : `"${g?.do}" is not a gesture`}; admissible: ${allowed.join(", ")}`,
        { remove: i },
      );
    }

    // marks
    // A whole-chart gesture acts on every row: a mark that says so ("ALL", "tout") is no row to resolve, and the closest
    // row offered in its place ("2015") sent a 12B editing around it until it ran out of turns (gx-waterfall, 2026-11-23).
    const everyRow = (m) => typeof m === "string" && !named(m) && /^\s*(?:all|\*|every(?:thing)?|tout(?:es?)?|tous|alle|todos?|todas?|tutti|tutte)\s*$/i.test(m);
    if (WHOLE_CHART.has(g.do) && (everyRow(g.mark) || (Array.isArray(g.marks) ? g.marks.length === 1 && everyRow(g.marks[0]) : everyRow(g.marks)))) {
      const field = everyRow(g.mark) ? "mark" : "marks";
      throw new GestureRefusal(`gestures[${i}].${field}`, `a ${g.do} acts on every row: it takes no ${field}`, { set: { index: i, field, value: undefined } }, { safe: true });
    }
    let marks = [];
    // A list given as `mark` is the gesture's marks (a 12B China scrolly wrote mark: [the next five]).
    // A null mark names no row (Qwen wrote { do: "pull-back", mark: null } and was offered a row in its place).
    if (g.mark != null) marks = (Array.isArray(g.mark) ? g.mark.flatMap((m) => listed(m) ?? [asName(m)]) : listed(g.mark) ?? [asName(g.mark)]).map((m) => resolve(m, i, "mark"));
    if (g.marks != null) {
      const given = (Array.isArray(g.marks) ? g.marks : [g.marks]).flatMap((m) => listed(m) ?? [asName(m)]);
      const drawn = (m) => named(m);
      // A row the beat gave that the plate does not hold (a map of Europe given the world's countries) is dropped, not
      // replaced by the closest drawn row: "CUB" became Cyprus and five others Iran (sealed2-wp-europe-map seeded, 12B,
      // 2026-11-26).
      // An entry no drawn row is spelt like goes the same way: Qwen kept only three-letter codes, named Kosovo
      // ("OWID_KOS") in its filter anyway, and the closest spelling put Barbados on the page (sealed-cm-map-2024 seeded,
      // 2026-11-28). A misspelt row ("Somallia") is still corrected.
      const unlike = (m) => {
        if (typeof m !== "string") return false;
        try {
          resolve(m, i, "marks");
          return false;
        } catch (error) {
          if (!(error instanceof GestureRefusal)) return false;
          const n = fold(m);
          return distance(n, fold(closest(m, rows))) > Math.max(2, Math.floor(n.length / 3));
        }
      };
      const off = given.filter((m) => !drawn(m) && (hooks.leftOut?.(m) || unlike(m)));
      const kept = given.filter((m) => !off.includes(m));
      if (off.length && kept.length)
        throw new GestureRefusal(
          `gestures[${i}].marks`,
          `${off.map((m) => `"${m}"`).join(", ")} ${off.length > 1 ? "are rows" : "is a row"} the plate does not draw: the marks are the ones it does`,
          { set: { index: i, field: "marks", value: kept.map((m) => resolve(m, i, "marks")) } },
          { safe: true },
        );
      const bad = given.findIndex((m) => !drawn(m));
      if (bad >= 0) {
        // Every wrong entry is fixed at once: one at a time, a 38-year run took 38 repairs and never converged.
        const fixed = given.map((m) => (drawn(m) ? m : closest(m, rows)));
        try {
          resolve(given[bad], i, `marks[${bad}]`);
        } catch (error) {
          if (!(error instanceof GestureRefusal)) throw error;
          throw new GestureRefusal(error.field, error.message.slice(error.field.length + 2), { set: { index: i, field: "marks", value: fixed } });
        }
      }
      marks = given.map((m, k) => resolve(m, i, `marks[${k}]`));
    }
    let of = [];
    if (Array.isArray(g.of)) of = g.of.flatMap((m) => listed(m) ?? [m]).map((m) => resolve(m, i, "of"));
    else if (listed(g.of)) of = listed(g.of).map((m) => resolve(m, i, "of"));
    const ofWhole = g.of === "whole";
    const needsMark = ["highlight", "name", "annotate", "compare", "bracket", "zoom"];
    if (needsMark.includes(g.do) && !marks.length)
      throw new GestureRefusal(
        `gestures[${i}]`,
        // A key that is present but undefined is an expression that read nothing (`subjects[0].name` over a list of
        // names: sealed2-fr-korea-lowest); "give mark" reads as already done, so say what the value came out as.
        ("mark" in g && g.mark === undefined) || ("marks" in g && g.marks === undefined)
          ? `${g.do}'s ${"mark" in g ? "mark" : "marks"} came out undefined: the expression that sets it reads a field the value does not have. Set it to a row name`
          : `${g.do} needs the row it acts on: give mark`,
        {
        set: { index: i, field: "mark", value: [...entities][0] ?? rows[0].name },
      });

    // The family reads its marks first: a time every series reads is the family's to resolve before the core sums it.
    hooks.shape?.(g, { marks, of, index: i, rows });

    // per-gesture shape
    // Rows of a rate do not add up: a bracket printed "Suma: 3023" for eight regions' beds per 100,000 residents.
    // A family whose marks do not add up (positions, time series) has no sum or share to bracket or count either.
    if ((g.do === "bracket" || g.do === "count") && !additive)
      throw new GestureRefusal(`gestures[${i}]`, `the ${family} family's values do not add up to a sum or a share: drop the ${g.do}, or compare the marks instead`, { remove: i });
    // A family whose marks count things (countries in bins) adds them up whatever the measure binned is.
    if ((g.do === "bracket" || g.do === "count") && !FAMILIES[family]?.counts && RATE.test([claim.takeaway, claim.subject, claim.unit].filter(Boolean).join(" "))) {
      // Several rows of a rate are set apart, or bounded, never compared: run l sent "all under 0.75" to compare,
      // which laid Hong Kong's length, unlabelled, under Macao (sealed2-fr-korea-lowest, 12B, 2026-11-25).
      // A figure that is no bound the rows keep is their sum, false for a rate: that gesture is only dropped.
      const field = typeof g.note === "string" && g.note.trim() ? "note" : typeof g.card === "string" && g.card.trim() ? "card" : null;
      const text = field ? g[field] : "";
      const figures = figuresIn(text);
      const values = marks.map((m) => rows.find((r) => r.name === m)?.value).filter(Number.isFinite);
      const bound = figures.find((n) => {
        const lead = text.slice(Math.max(0, n.index - 30), n.index);
        return !n.percent && ((BOUND_BELOW.test(lead) && values.every((v) => v < n.value)) || (BOUND_ABOVE.test(lead) && values.every((v) => v > n.value)));
      });
      if (marks.length > 1 && (bound || !figures.length)) {
        const value = bound
          ? { do: "reference", value: bound.value, ...(field ? { [field]: text } : {}) }
          : { do: "filter", marks, ...(field ? { [field]: text } : {}) };
        throw new GestureRefusal(`gestures[${i}]`, `the measure is a rate, and rates do not add up to a sum or a share: ${bound ? `to state the bound ${marks.join(", ")} share, draw a rule at it` : `to set ${marks.join(", ")} apart, filter them`}: ${JSON.stringify(value)}`, {
          set: { index: i, value },
        });
      }
      throw new GestureRefusal(`gestures[${i}]`, `the measure is a rate, and rates do not add up to a sum or a share: drop the ${g.do}, or compare the rows instead`, { remove: i });
    }
    if (g.do === "bracket" && marks.length === 1 && !ofWhole && !of.length)
      throw new GestureRefusal(`gestures[${i}].of`, `a bracket on one row measures it against something: give of: "whole"`, {
        set: { index: i, field: "of", value: "whole" },
      });
    if (g.do === "bracket" && marks.length > 1 && format === "static") {
      const at = marks.map((m) => rows.findIndex((r) => r.name === m)).sort((a, b) => a - b);
      if (at.at(-1) - at[0] !== at.length - 1) {
        const run = rows.slice(at[0], at.at(-1) + 1).map((r) => r.name);
        throw new GestureRefusal(`gestures[${i}].marks`, `a static bracket spans rows that sit together; the run is ${run.join(", ")}`, {
          set: { index: i, field: "marks", value: run },
        });
      }
    }
    // A bracket whose own words name three or more drawn rows spans those rows: a 12B wrote mark "United States", of
    // "whole", and a card naming the next five, twice; the plate then bracketed one row against everything.
    if (g.do === "bracket" && marks.length === 1) {
      const words = rowsNamedIn([g.note, ...[g.card ?? []].flat()].filter(Boolean).join(" "), rows);
      // Three or more: two may be the subject and the row it is compared with ("214 … more than twice Porto").
      if (words.length > 2 && words.includes(marks[0]))
        throw new GestureRefusal(`gestures[${i}].marks`, `the bracket's words name ${words.join(", ")}, but it spans only ${marks[0]}: give marks: [${words.map((w) => JSON.stringify(w)).join(", ")}]`, {
          set: { index: i, value: { ...Object.fromEntries(Object.entries(g).filter(([k]) => k !== "mark" && k !== "of")), marks: words } },
        });
    }
    // Run 10 on Osaurus compared "2015 · Africa" with "2015 · Africa": the plate drew two rules and two labels on one spot.
    if (g.do === "compare" && marks.length > 1 && new Set(marks).size < marks.length) {
      const kept = [...new Set(marks)];
      const rest = Object.fromEntries(Object.entries(g).filter(([k]) => k !== "mark" && k !== "marks"));
      throw new GestureRefusal(`gestures[${i}].marks`, `the compare names the same row twice (${kept.join(", ")}): compare it with another row, or with the whole`, {
        set: { index: i, value: kept.length > 1 ? { ...rest, marks: kept } : { do: g.do, mark: kept[0], of: "whole", ...rest } },
        // Two rows or more once each is the same picture, not a choice (marks: ["2023", "2023"], sealed2-fr-france-italie).
      }, { safe: kept.length > 1 });
    }
    // A filter on every row sets nothing apart, and a page that draws every row a gesture names drew 165 bars whose
    // names piled into one smear (sealed2-wp-half-seats, Qwen3.5-9B, 2026-11-26: marks [6 targets, …159 others], note
    // "6 of 165 countries"). The count its words state is the rows it keeps, in the order it listed them.
    // The other families refuse it in their own words (a place, a circle, a key); the length family had none.
    if (g.do === "filter" && family === "length" && rows.length > 1 && new Set(marks).size >= rows.length) {
      const text = [g.note, ...[g.card ?? []].flat()].filter((t) => typeof t === "string").join(" ");
      const count = figuresIn(text).find((n) => !n.percent && Number.isInteger(n.value) && n.value > 0 && n.value < rows.length)?.value;
      const rest = Object.fromEntries(Object.entries(g).filter(([k]) => k !== "mark" && k !== "marks"));
      throw new GestureRefusal(`gestures[${i}].marks`, `the filter keeps every row, so it sets nothing apart: ${count ? `keep the ${count} its words count` : "give only the rows it keeps, or drop it"}`,
        count ? { set: { index: i, value: { ...rest, marks: [...new Set(marks)].slice(0, count) } } } : { remove: i }, { safe: true });
    }
    // A rate's rows add up to no whole: a compare of South Korea's fertility rate with of: "whole" drew a bar for the sum
    // of ten countries' rates and shrank every real bar to a sliver (sealed2-fr-korea-lowest, 12B, 2026-11-24).
    const rate = !FAMILIES[family]?.counts && RATE.test([claim.takeaway, claim.subject, claim.unit].filter(Boolean).join(" "));
    const second = () => rows.filter((r) => r.name !== marks[0] && Number.isFinite(r.value)).sort((a, b) => b.value - a.value)[0];
    if (g.do === "compare" && ofWhole && rate && marks.length === 1 && second()) {
      const rest = Object.fromEntries(Object.entries(g).filter(([k]) => !["mark", "marks", "of"].includes(k)));
      throw new GestureRefusal(`gestures[${i}].of`, `the measure is a rate, and rates add up to no whole: compare ${marks[0]} with another row, marks: [${JSON.stringify(marks[0])}, ${JSON.stringify(second().name)}]`, {
        set: { index: i, value: { ...rest, marks: [marks[0], second().name] } },
      });
    }
    // A compare of one row with several lays their sum under it: Macao's fertility rate against the sum of seven others'
    // (6.53), a dark bar that measures nothing (sealed2-fr-korea-lowest run h, 12B, 2026-11-24).
    const against = [...marks.slice(1), ...of].filter((m) => m !== marks[0]);
    // Shares of their own bases have no sum either: Rwanda laid over the next nine's 448.3 % (sealed2-wp-rwanda-top).
    const sharesApart = ownShares && !oneWholeOf([marks[0], ...against]);
    if (g.do === "compare" && (rate || sharesApart) && against.length > 1) {
      const rest = Object.fromEntries(Object.entries(g).filter(([k]) => !["mark", "marks", "of"].includes(k)));
      const pair = [marks[0], against[0]];
      // Applied in code: told three times, Qwen3.5-9B never sent the pair and the craft stopped with no render
      // (sealed2-wp-half-seats seeded, 2026-11-26). Words that state the others' sum state a figure no row holds, so
      // the gesture goes rather than keep them under two bars.
      const sum = against.map((m) => rows.find((r) => r.name === m)?.value).filter(Number.isFinite).reduce((a, b) => a + b, 0);
      const words = [g.note, ...[g.card ?? []].flat()].filter((t) => typeof t === "string").join(" ");
      const statesSum = figuresIn(words).some((n) => Math.abs(n.value - sum) <= Math.max(0.05, sum * 0.005));
      throw new GestureRefusal(`gestures[${i}].marks`, `the measure is ${rate ? "a rate" : "a share of each row's own base"}, and a compare with several rows lays their sum, which ${rate ? "a rate does" : "shares do"} not have: ${statesSum ? "its words state that sum, so drop it" : `compare ${marks[0]} with one row, marks: [${pair.map((m) => JSON.stringify(m)).join(", ")}]`}`,
        statesSum ? { remove: i } : g.of === undefined && !("mark" in g) ? { set: { index: i, field: "marks", value: pair } } : { set: { index: i, value: { ...rest, marks: pair } } },
        { safe: true });
    }
    if (g.do === "compare" && marks.length === 1 && !ofWhole && !of.length) {
      // The row the note sets against the mark is the second row: "Cyprus, 14.7% vs Hungary, 15.6%" compares the two,
      // and pairing them loses nothing the beat wrote (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26). Shares of their
      // own bases, like a rate, add up to no whole to set the mark against.
      const named = rowsNamedIn(g.note ?? "", rows).map((n) => rows.find((r) => r.name === n)).find((r) => r && r.name !== marks[0] && Number.isFinite(r.value));
      const other = named ?? second();
      const pair = other ? `marks: [${JSON.stringify(marks[0])}, ${JSON.stringify(other.name)}]` : "";
      const paired = other && (named || rate || ownShares);
      throw new GestureRefusal(
        `gestures[${i}].marks`,
        paired ? `a compare needs a second row: ${pair}` : `a compare needs a second row: ${pair ? `${pair}, or ` : ""}of: "whole" to set ${marks[0]} against all the rest`,
        paired
          ? { set: { index: i, value: { ...Object.fromEntries(Object.entries(g).filter(([k]) => k !== "mark" && k !== "marks")), marks: [marks[0], other.name] } } }
          : { set: { index: i, field: "of", value: "whole" } },
        { safe: Boolean(named) },
      );
    }
    // mvq71 (Qwen3.5-9B, dot-density video) wrote the takeaway as the filter's note, with the exact count where the
    // takeaway rounds: the frame printed its title twice. Words compared without figures, so 8 872 matches 8 900.
    const words = (t) => fold(t ?? "").replace(/[\p{N}]+/gu, " ").replace(/[^\p{L}]+/gu, " ").trim();
    if (typeof g.note === "string" && claim.takeaway && words(g.note) && words(g.note) === words(claim.takeaway))
      throw new GestureRefusal(`gestures[${i}].note`, `the note repeats the takeaway, which the title already prints: say what this gesture adds, or drop the note`, {
        set: { index: i, value: Object.fromEntries(Object.entries(g).filter(([k]) => k !== "note")) },
      });
    if (g.do === "zoom" && !figuresIn(g.note).length)
      throw new GestureRefusal(`gestures[${i}].note`, `a zoom prints its factor (no-let-camera-magnification): write it in the note, e.g. "×3"`, {
        remove: i,
      });

    // derived figures: own (what this gesture states) and context
    const sumOf = (names) => names.reduce((s, n) => s + valueOf.get(n), 0);
    const own = [];
    // The percentages this gesture draws: a stated "n %" is checked against these and the rows' own values only.
    const percents = [];
    const gapPercents = [];
    // A reveal of a row draws it, so it may state its figure: "6 countries" on the reveal of a block of 6 was refused
    // as other rows' figure, after the takeaway check asked for that note (sealed2-wp-half-seats, 12B, 2026-11-25).
    if (["highlight", "name", "annotate", "filter", "zoom", "count", "reveal"].includes(g.do)) own.push(...marks.map((m) => valueOf.get(m)));
    // A set's figure is its mean: told to state the set's figure in ONE gesture, a highlight on every country with the
    // takeaway's per-country mean was refused for the nearest single country (gx-cartogram, Qwen3.5-9B, 2026-11-23).
    // It is in the rows' own unit, so a share in % is checked against it as against each row's value.
    if (["highlight", "filter"].includes(g.do) && marks.length > 1) {
      const mean = sumOf(marks) / marks.length;
      own.push(mean);
      percents.push(mean);
    }
    // A filter's reading is "6 of 165": the rows it keeps out of all the rows drawn (gesture-scrolly's own label).
    if (g.do === "filter") own.push(rows.length);
    if (g.do === "count") own.push(marks.length || rows.length, sumOf(marks.length ? marks : rows.map((r) => r.name)));
    if (g.do === "bracket") {
      const s = sumOf(marks);
      // Shares each of their own base add up to nothing: the bracket draws their range, not their sum.
      own.push(...(ownShares && !oneWholeOf(marks) ? [] : [s]), ...marks.map((m) => valueOf.get(m)));
      // How many rows the bracket holds ("the next 8") is a figure it draws.
      if (marks.length > 1) own.push(marks.length);
      if (ofWhole) own.push((s / whole) * 100, s / whole);
      if (ofWhole) percents.push((s / whole) * 100);
      // Against a list of rows: their sum, the two together, and the marks' share of them.
      if (of.length) {
        const t = sumOf(of);
        own.push(t, s + t, s - t, t - s, (s / (s + t)) * 100);
        percents.push((s / (s + t)) * 100);
      }
    }
    let ratio;
    if (g.do === "compare") {
      const a = valueOf.get(marks[0]);
      const b = marks.length > 1 ? sumOf(marks.slice(1)) : ofWhole ? whole : sumOf(of);
      ratio = a / b;
      // A compare states the two lengths, their gap, their ratio, or the gap as a percent of either. Its share of the
      // whole was admitted once, and "13% fewer beds per resident than Łódzkie" passed on Mazowieckie's 12.8 % share
      // when the gap is 3.5 %.
      // The note's own word says which way the gap runs from the subject: "China emitted 60% more" was offered for
      // a subject 150 % above the United States (60 % is how far the United States falls short of China).
      const said = String(g.note ?? "");
      const more = MORE.test(said);
      const less = LESS.test(said);
      // A sentence that names the compared row before its direction word speaks of it ("the United States emitted
      // 60% less"); named after it, the row is the reference ("3,5% mniej niż Łódzkie").
      const at = (name) => said.toLowerCase().indexOf(String(name).toLowerCase());
      const other = marks.length > 1 ? marks[1] : of[0];
      const word = said.search(more ? MORE : LESS);
      const flipped = other !== undefined && at(other) >= 0 && word >= 0 && at(other) < word && (at(marks[0]) < 0 || at(other) < at(marks[0]));
      const [x, y] = flipped ? [b, a] : [a, b];
      const gaps = more && !less ? [(x / y - 1) * 100] : less && !more ? [(1 - x / y) * 100] : [(a / b - 1) * 100, (1 - a / b) * 100, (b / a - 1) * 100, (1 - b / a) * 100];
      own.push(a, b, a - b, b - a, ratio, 1 / ratio, ...gaps);
      // A fall is said without its sign: "spadek 43,2" over −43.2 was refused, and the refusal offered the gap with the
      // other row, 62.7, which the video printed as coal's fall (sealed6-pl-mix-change, 12B, 2026-12-11).
      own.push(...[a, b].filter((v) => v < 0).map(Math.abs));
      const ends = [marks[0], marks[1] ?? of[0]].map(Number);
      if (ends.every((y) => Number.isInteger(y) && y >= 1500 && y < 2100)) own.push(Math.abs(ends[1] - ends[0]));
      percents.push(...gaps);
      gapPercents.push(...gaps);
      for (const wrong of [marks.length === 2 ? labelledReadings(said, [a, b]) : undefined, spanOfYears(said, marks.length > 1 ? marks : [marks[0], ...of], claim.language)].filter(Boolean))
        throw new GestureRefusal(`gestures[${i}].note`, `says ${wrong.raw} where ${marks.join(" and ")} give ${wrong.own}: write "${wrong.fixed}"`, {
          set: { index: i, field: "note", value: wrong.fixed },
        }, { safe: true });
      // A figure the note states as a gap is the gap.
      for (const n of gapFigures(said)) {
        const gap = Math.abs(a - b);
        const scaleOf = SCALES.find((k) => matches(n, gap * 10 ** k) || matches(n, a * 10 ** k) || matches(n, b * 10 ** k)) ?? 0;
        if (matches(n, gap * 10 ** scaleOf)) continue;
        const fixed = said.slice(0, n.index) + formatLike(n, gap * 10 ** scaleOf) + said.slice(n.index + n.raw.length);
        throw new GestureRefusal(`gestures[${i}].note`, `states ${n.raw} as a gap, but the gap between ${marks[0]} and what it is compared with is ${formatLike(n, gap * 10 ** scaleOf)}: write "${fixed}"`, {
          set: { index: i, field: "note", value: fixed },
        }, { safe: true });
      }
      if (ofWhole) own.push((a / whole) * 100);
      if (ofWhole) percents.push((a / whole) * 100);
    }
    if (g.do === "reference") own.push(Number(g.value));
    // A rule's note that places named rows on a side of it states each one's side: "Above 15 %: Cyprus and Hungary at
    // or below this level" put Hungary, 15.6, under a line at 15 (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26).
    if (g.do === "reference" && g.axis !== "x" && g.note && Number.isFinite(Number(g.value))) {
      const v = Number(g.value);
      const text = fold(String(g.note));
      const SIDE = /\b(at or below|at or above|below|under|beneath|above|over|au-dessus|en dessous|en-dessous|sous)\b/g;
      const sides = [...text.matchAll(SIDE)].map((m) => ({ at: m.index, low: /below|under|beneath|dessous|sous/.test(m[1]), word: m[1] }));
      const placed = rowsNamedIn(String(g.note), rows)
        .map((name) => ({ name, at: text.indexOf(fold(name)), value: valueOf.get(name) }))
        .filter((x) => x.at >= 0 && Number.isFinite(x.value))
        .map((x) => ({ ...x, side: sides.find((sd) => sd.at > x.at) }))
        .filter((x) => x.side);
      const wrong = placed.filter((x) => (x.side.low ? x.value > v : x.value < v));
      if (wrong.length) {
        const hold = placed.filter((x) => !wrong.includes(x));
        const fr = /dessous|dessus|sous/.test(wrong[0].side.word);
        const fixed = hold.length ? `${hold.map((x) => x.name).join(fr ? " et " : " and ")} ${hold[0].side.word} ${valueSaid(g.value)}` : undefined;
        throw new GestureRefusal(`gestures[${i}].note`, `places ${wrong.map((x) => `${x.name} (${valueSaid(x.value)})`).join(", ")} ${wrong[0].side.word} the line at ${valueSaid(g.value)}, on its other side${fixed ? `: write "${fixed}"` : ": drop the note"}`,
          fixed ? { set: { index: i, field: "note", value: fixed } } : { set: { index: i, field: "note", value: undefined } }, { safe: true });
      }
    }
    // A rule sits on the drawn measure's axis: one placed at another column's figure draws it as if it were that
    // measure (a 12B ruled Centro's raw count, 412, across a per-100,000 axis). Said in a note it stays true.
    if (g.do === "reference" && g.axis !== "x" && !rows.some((r) => Math.abs(r.value - Number(g.value)) <= 0.5 * 10 ** -decimalsOf(g.value) + 1e-9) && Object.values(claim.facts ?? {}).flat().some((f) => Math.abs(f - Number(g.value)) < 1e-9))
      throw new GestureRefusal(`gestures[${i}].value`, `${valueSaid(g.value)} is a figure of another column, not of the measure the axis draws: write it in a note on its row (annotate) instead of a rule`, { remove: i });
    if (g.do === "rescale") own.push(Number(g.value));
    // The family's own figures (a crossing, a slope, a median) and conflicts, from its kit.
    const ctx = { marks, of, valueOf, rows, claim, index: i };
    // The family's figures may be percentages too (a share of the field): they join both pools.
    const familyFigures = hooks.figures ? hooks.figures(g, ctx).filter(Number.isFinite) : [];
    own.push(...familyFigures);
    percents.push(...familyFigures);
    namedReading(g, i, marks, rows, valueOf);
    // Only French spaces a colon off (sealed2-wp-world-rise: an English note read "1990 : 9.3%").
    const lang = String(claim.language ?? "").trim().toLowerCase();
    if (lang && !lang.startsWith("fr") && typeof g.note === "string" && /[ \u00a0\u202f]+[:;!?]/u.test(g.note)) {
      const fixed = g.note.replace(/[ \u00a0\u202f]+([:;!?])/gu, "$1");
      throw new GestureRefusal(`gestures[${i}].note`, `spaces a colon off as French does, in a story written in ${claim.language}: write "${fixed}"`, { set: { index: i, field: "note", value: fixed } }, { safe: true });
    }
    // Readings printed together at one precision: a format stripping ".0" wrote "27% in 2025 vs 9.3% in 1990" beside the
    // end label "World 27.0" (sealed2-wp-world-rise seeded, 12B, 2026-11-26). Only a figure that IS a drawn reading of
    // this gesture's marks at the others' decimals gets its zeros back.
    if (typeof g.note === "string") {
      const readings = marks.map((m) => valueOf.get(m)).filter(Number.isFinite);
      const figs = figuresIn(g.note).filter((n) => !n.exp && readings.some((v) => Math.abs(n.value - v) <= 0.5 * 10 ** -n.decimals + 1e-9));
      // The other notes' decimals only for a note whose readings are all whole (a stripped ".0"): "4.852 → 2.25" keeps its own.
      const d = Math.max(0, ...figs.map((n) => n.decimals)) || notedDecimals;
      const mark = figs.find((n) => n.decimals === d)?.separator ?? (d === notedDecimals ? notedMark : undefined);
      // A bound is no reading: "3 countries above 45%" stays whole beside Sweden's 45.
      const bound = (n) => [BOUND_ABOVE, BOUND_BELOW].some((re) => re.test(g.note.slice(Math.max(0, n.index - 30), n.index)));
      const short = figs.filter((n) => n.decimals < d && !n.grouped && !bound(n) && readings.some((v) => Number(v.toFixed(d)) === n.value));
      if (d && mark && short.length) {
        let fixed = g.note;
        for (const n of [...short].sort((a, b) => b.index - a.index))
          fixed = fixed.slice(0, n.index) + `${n.raw}${n.decimals ? "" : mark}`.padEnd(n.raw.length + (n.decimals ? 0 : 1) + d - n.decimals, "0") + fixed.slice(n.index + n.raw.length);
        throw new GestureRefusal(`gestures[${i}].note`, `prints its readings at two precisions (${figs.map((n) => n.raw).join(", ")}): write "${fixed}"`, { set: { index: i, field: "note", value: fixed } }, { safe: true });
      }
    }
    hooks.refuse?.(g, ctx);
    // The whole only where values add up, and ranks only for a few marks: a highlighted series of thirty readings made
    // every integer up to thirty a "rank", and a sum of ranks at a power of ten passed for "rank 2".
    const facts = marks.flatMap((m) => claim.facts?.[m] ?? []);
    const context = [...(additive ? [whole] : []), ...(marks.length <= 3 ? marks.map((m) => rankOf.get(m)) : []), ...facts];

    // A note with a hole where its figure was: a sign or a unit with no number. Each hole takes its mark's value, in
    // order (gx-stacked-bar static, Qwen3.5-9B, 2026-11-14: "+TWh contre + pour la France").
    if (g.note !== undefined && g.do !== "zoom") {
      // Code written into the note (fr(spain.parts[ADDED]), ${…}) prints as is: it is dropped, and the hole it leaves
      // takes its mark's figure like any other (gx-stacked-bar web, Qwen3.5-9B, 2026-11-17).
      const marked = withoutCode(String(g.note), "\u0000");
      const note = marked.replaceAll("\u0000", "");
      const coded = marked !== note;
      // A unit written twice after its figure ("100 % %": a format that already ends in its unit, then the unit again)
      // is one unit too many, not a hole (gx-choropleth video, Qwen3.5-9B, mvq69).
      const twice = /(\d[\d\s.,]*\s*)(TWh|GWh|MWh|kWh|GW|MW|kW|Gt|Mt|km²|%)\s+\2(?=$|[\s.,;:)])/gu;
      if (!coded && twice.test(note)) {
        const fixed = note.replace(twice, "$1$2");
        throw new GestureRefusal(`gestures[${i}].note`, `"${g.note}" has its unit written twice after its figure: write "${fixed}"`, {
          set: { index: i, field: "note", value: fixed },
        }, { safe: true });
      }
      // A sign written twice before its figure ("−−43.186": a typed sign, then a signed format) is one sign too many,
      // not a hole: the hole read "−43 −43.186" (sealed6-pl-mix-change video, 12B, 2026-12-03). The figure's own stays.
      const doubled = /[−+\-–]\s*([−+\-–])(?=\s*\d)/gu;
      if (!coded && doubled.test(note)) {
        const fixed = note.replace(doubled, "$1");
        throw new GestureRefusal(`gestures[${i}].note`, `"${g.note}" has its sign written twice before its figure: write "${fixed}"`, {
          set: { index: i, field: "note", value: fixed },
        }, { safe: true });
      }
      let holes = noteHoles(note);
      // Code with no sign or unit around it leaves no hole: its own place takes the figure.
      if (!holes.length && coded) holes = [...marked.matchAll(/\u0000/g)].map((m, k) => ({ at: m.index - k, pad: "" }));
      if (holes.length) {
        const comma = /[àâçéèêëîïôûùüœ’]/i.test(`${claim.takeaway ?? ""}${g.note}`);
        const say = (v) => { const s = Math.abs(v) >= 10 ? String(Math.round(Math.abs(v))) : Math.abs(v).toFixed(1); return comma ? s.replace(".", ",") : s; };
        const values = marks.map((m) => valueOf.get(m)).filter(Number.isFinite);
        if (values.length < holes.length)
          throw new GestureRefusal(`gestures[${i}].note`, `"${g.note}" has no figure where its sign or unit stands: write the number there, or drop the note`, { set: { index: i, field: "note", value: undefined } });
        let fixed = note;
        holes.forEach((h, k) => { const at = h.at + fixed.length - note.length; fixed = fixed.slice(0, at) + say(values[k]) + h.pad + fixed.slice(at); });
        fixed = fixed.replace(/ +([,.;:)])/g, "$1").replace(/ {2,}/g, " ").trim();
        throw new GestureRefusal(`gestures[${i}].note`, coded ? `"${g.note}" holds code, which a note prints as is (no \${…} or call is evaluated in it): write "${fixed}"` : `"${g.note}" has no figure where its sign or unit stands (a note is literal text: no \${…} is evaluated in it): write "${fixed}"`, {
          set: { index: i, field: "note", value: fixed },
        });
      }
    }

    // notes: every number is one of the gesture's figures, at the note's precision
    if (g.note !== undefined && g.do !== "zoom") {
      // The digits of a name the note writes ("60-64", "2023") are the name, not a figure: blanked at their place.
      const names = [...new Set(rows.flatMap((r) => [r.name, r.key, r.series, r.group]).filter((v) => v !== undefined).map(String))]
        .filter((n) => /\d/.test(n))
        .sort((a, b) => b.length - a.length);
      let read = String(g.note);
      for (const n of names) read = read.split(n).join(" ".repeat(n.length));
      const stated = figuresIn(read);
      // sealed2-wp-world-rise (12B, 2026-11-25): "Europe is significantly higher than the world average." stated no
      // figure; a compare's note states the readings it lays side by side (GRAMMAR.md, compare).
      if (g.do === "compare" && !stated.length && marks.length === 2 && marks.every((m) => Number.isFinite(valueOf.get(m)))) {
        // No connective word: the note may be in any language; a parenthesis reads in all of them.
        const comma = /[àâçéèêëîïôûùüœ’]/i.test(`${claim.takeaway ?? ""}${g.note}`);
        // At the fewest decimals (one at least) that set the two readings apart, up to their own: one decimal printed 0.717
        // and 0.662 as "0.7, 0.7" (sealed2-fr-korea-lowest seeded, 12B, 2026-11-26).
        const pair = marks.map((m) => valueOf.get(m));
        const own = Math.min(6, Math.max(1, ...pair.map(decimalsOf)));
        const places = [1, 2, 3, 4, 5, 6].find((d) => d >= own || pair[0].toFixed(d) !== pair[1].toFixed(d));
        const say = (v) => { const s = Math.abs(v) >= 100 && Math.round(pair[0]) !== Math.round(pair[1]) ? String(Math.round(v)) : v.toFixed(places); return comma ? s.replace(".", ",") : s; };
        const label = (m) => { const r = rows.find((x) => x.name === m); return String(r?.series ?? r?.name ?? m); };
        const fixed = `${String(g.note).trim().replace(/[.!]+$/, "")} (${marks.map((m) => `${label(m)} ${say(valueOf.get(m))}`).join(comma ? " ; " : ", ")})`;
        // The fix keeps every word of the note and appends the drawn readings: applied, not refused.
        throw new GestureRefusal(`gestures[${i}].note`, `"${g.note}" states no figure: a compare's note states the readings it sets side by side: write "${fixed}"`, {
          set: { index: i, field: "note", value: fixed },
        }, { safe: true });
      }
      // Shares of their own bases written as an addition ("55.7% + 55.0% + 50.8% = …") still add them up, whatever the
      // result says (sealed2-wp-half-seats seeded, Qwen3.5-9B, 2026-11-26: "… = 50.2–55.7%" printed beside the bracket).
      if (ownShares && family === "length" && g.do === "bracket" && marks.length > 1 && !oneWholeOf(marks) && stated.length && /\d\s*%?\s*\+\s*\d/.test(read)) {
        const fixed = asRange(stated[0].raw, { ...stated[0], index: 0 }, marks) + (stated[0].percent ? "%" : "");
        throw new GestureRefusal(
          `gestures[${i}].note`,
          `"${g.note}" adds up ${marks.length} rows that are each a share of their own base: shares of different places do not add up — state their range: write "${fixed}"`,
          { set: { index: i, field: "note", value: fixed } },
          { safe: true },
        );
      }
      const asPercent = [...percents, ...marks.map((m) => valueOf.get(m)), ...marks.flatMap((m) => claim.facts?.[m] ?? [])];
      // Shares drawn on a 0–1 scale read as per cent: Europe's 0.3263 is "32.6%".
      if (rows.some((r) => Number.isFinite(r.value)) && rows.every((r) => !Number.isFinite(r.value) || Math.abs(r.value) <= 1))
        asPercent.push(...marks.map((m) => valueOf.get(m) * 100), ...familyFigures.map((f) => f * 100));
      // One power-of-ten scale for the whole note: the rows may be in tonnes and the note in Gt.
      const scale = SCALES.map((k) => ({ k, hits: stated.filter((n) => !n.percent && [...own, ...context].some((f) => matches(n, f * 10 ** k))).length }))
        .reduce((best, c) => (c.hits > best.hits ? c : best), { k: 0, hits: -1 }).k;
      const figures = [...own, ...context].map((f) => f * 10 ** scale);
      for (const n of stated) {
        // A figure with no percent sign is never a percentage gap: "4,3 beds per million fewer" was offered "3,4", the
        // gap in percent, when the gap is 132 beds per million.
        // A percent only ever matches a percentage or a row's own value, never any figure of the gesture.
        // A figure signed "+" is a change: a raw cell of the row is not one. mvg21 (gx-dot-strip web, the 12B,
        // 2026-11-18) printed "+30 points contre +0" for Suède's +2,1, and the 0 matched Suède's 0 TWh of oil.
        const changes = n.raw.startsWith("+") ? [...own, ...context.slice(0, context.length - facts.length)].map((f) => f * 10 ** scale) : figures;
        const pool = n.percent ? asPercent : changes.filter((f) => !gapPercents.some((p) => Math.abs(p * 10 ** scale - f) < 1e-9));
        // Parts of one whole (a stack's cells for one country: "France · Gaz") do add: they share a key, group or series.
        const oneWhole = oneWholeOf(marks);
        if (ownShares && !oneWhole && g.do === "bracket" && marks.length > 1 && matches(n, sumOf(marks))) {
          const fixed = asRange(g.note, n, marks);
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `states ${n.raw}, the sum of ${marks.length} rows that are each a share of their own base: shares of different places do not add up — state their range instead: write "${fixed}"`,
            { set: { index: i, field: "note", value: fixed } },
            { safe: true },
          );
        }
        if (pool.some((f) => matches(n, f))) continue;
        // A whole number that counts places is a count, not a figure of the rows: "Next 7 lowest: Taiwan, Singapore…"
        // was refused for its 7 and the repair dropped the note (sealed2-fr-korea-lowest video, 12B, 2026-11-24).
        // A true count only: the gesture's marks, the places the note names, or the marks no earlier gesture showed.
        if (!n.percent && !n.sign && Number.isInteger(n.value) && n.value >= 1 && countsPlaces(read, n)) {
          const earlier = new Set(out.flatMap((o) => o.marks ?? []));
          const named = rows.filter((r) => String(g.note).includes(String(r.name))).length;
          if ([marks.length, named, marks.filter((m) => !earlier.has(m)).length].includes(n.value)) continue;
        }
        // A bound every row the gesture acts on keeps is true as written: "Les 7 pays suivants restent sous 1,2".
        const lead = read.slice(Math.max(0, n.index - 30), n.index);
        const markValues = marks.map((m) => valueOf.get(m)).filter(Number.isFinite).map((v) => v * 10 ** scale);
        if (!n.percent && markValues.length && ((BOUND_BELOW.test(lead) && markValues.every((v) => v < n.value)) || (BOUND_ABOVE.test(lead) && markValues.every((v) => v > n.value)))) continue;
        // One end of a range "a–b" is fixed with the other: the range is the rows it covers, low end first. Swapping the
        // wrong end alone offered "75.8% vs 53.1%–49.5%", a range upside down (sealed3-ob-pacific-top, 12B, 2026-11-27).
        const pairEnd = stated.find((o) => o !== n && /^\s*%?\s*[\u2013\u2014-]\s*$/.test(o.index > n.index ? read.slice(n.index + n.raw.length, o.index) : read.slice(o.index + o.raw.length, n.index)));
        if (pairEnd && marks.length > 1) {
          const [first, last] = pairEnd.index > n.index ? [n, pairEnd] : [pairEnd, n];
          const elsewhere = stated.filter((o) => o !== first && o !== last);
          const covered = marks.map((m) => valueOf.get(m)).filter(Number.isFinite).map((v) => v * 10 ** scale).filter((v) => !elsewhere.some((o) => matches(o, v)));
          // One row left (a compare of shares cut to a pair): the range is that row's one figure.
          if (covered.length) {
            const lo = Math.min(...covered), hi = Math.max(...covered);
            if (!(matches(first, lo) && matches(last, hi))) {
              const note = String(g.note);
              const span = lo === hi ? formatLike(first, lo) + (first.percent && !last.percent ? "%" : "") : null;
              const fixed = span !== null
                ? note.slice(0, first.index) + formatLike(last, lo) + note.slice(last.index + last.raw.length)
                : note.slice(0, first.index) + formatLike(first, lo) + note.slice(first.index + first.raw.length, last.index) + formatLike(last, hi) + note.slice(last.index + last.raw.length);
              throw new GestureRefusal(
                `gestures[${i}].note`,
                span !== null
                  ? `states the range ${first.raw}\u2013${last.raw}, but this ${g.do} draws one row beside ${elsewhere.length ? "the other figure" : "it"}, at ${formatLike(last, lo)}: write "${fixed}"`
                  : `states the range ${first.raw}\u2013${last.raw}, but the rows this ${g.do} draws beside ${elsewhere.length ? "the other figure" : "it"} run from ${formatLike(first, lo)} to ${formatLike(last, hi)}: write "${fixed}"`,
                { set: { index: i, field: "note", value: fixed } },
                { safe: true },
              );
            }
          }
        }
        // A fix offers only what this gesture itself draws: a rank or a count may be stated, never substituted for a
        // figure ("4,3 beds fewer" was offered Mazowieckie's rank, "3,0").
        const drawn = n.percent && percents.length ? percents : [...own, ...(ofWhole ? [whole] : [])].map((x) => x * 10 ** scale).filter((x) => n.percent || !gapPercents.some((p) => Math.abs(p * 10 ** scale - x) < 1e-9));
        const best = drawn.length ? drawn.reduce((p, f) => (Math.abs(f - n.value) < Math.abs(p - n.value) ? f : p), drawn[0]) : Infinity;
        // The mean of every drawn row, on a highlight or filter of fewer: the note is the set's, the marks too narrow.
        // Offering the nearest mark's value instead put Russia's 35,9 under "Moyenne par pays" (gx-cartogram, 2026-11-23).
        const every = rows.filter((r) => Number.isFinite(r.value));
        if (["highlight", "filter"].includes(g.do) && every.length > 1 && marks.length < every.length && matches(n, sumOf(every.map((r) => r.name)) / every.length))
          throw new GestureRefusal(
            `gestures[${i}].marks`,
            `the note states ${n.raw}, the mean of every place, but this ${g.do} acts on ${marks.length}: act on every place, or state ${marks.length === 1 ? "its own figure" : "their figure"}`,
            { set: { index: i, field: "marks", value: every.map((r) => r.name) } },
          );
        // A true figure of other rows: the gesture's marks are likely wrong, not the number, so the note goes.
        if (!n.percent && dataFigures.some((f) => matches(n, f * 10 ** scale)))
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `states ${n.raw}, a figure of other rows than this ${g.do} draws: check the rows it acts on (mark, marks, of), or drop the note`,
            { set: { index: i, field: "note", value: undefined } },
          );
        // A zero for a bracket's total is a unit slip (divided twice), not wrong rows: hand back the total.
        if (n.value === 0 && g.do === "bracket" && own[0]) {
          const total = formatLike(n, own[0] * 10 ** scale);
          throw new GestureRefusal(`gestures[${i}].note`, `prints ${n.raw} for rows that sum to ${total}: the note's figure is already in the plate's unit, do not divide it again — a value that works: ${total}`, {
            set: { index: i, field: "note", value: g.note.slice(0, n.index) + total + g.note.slice(n.index + n.raw.length) },
          });
        }
        // A 0 is never within half of anything, so a count beat.mjs computed wrong (mvq42: blocks counted with inverted
        // bounds, "0 pays seulement" where the block draws 6) would only ever be told to drop the note.
        const markValue = marks.length === 1 ? valueOf.get(marks[0]) : undefined;
        if (n.value === 0 && !n.percent && Number.isFinite(markValue) && markValue > 0) {
          const count = formatLike(n, markValue * 10 ** scale);
          const fixed = g.note.slice(0, n.index) + count + g.note.slice(n.index + n.raw.length);
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `states 0 where ${marks[0]}, which this ${g.do} draws, holds ${count}: a figure beat.mjs computes for the note came out 0 — check the code that computes it — a value that works: ${fixed}`,
            { set: { index: i, field: "note", value: fixed } },
          );
        }
        // Nothing this gesture draws is near the figure: the nearest would only swap one false number for another (a
        // China bracket on the wrong rows was offered the United States' total as "the next five"), so the note goes.
        // Shares of their own bases: the bracket's figure is their range, never the sum it would offer next and then refuse
        // (sealed2-wp-rwanda-top, 12B, 2026-11-25: "448.3 %" offered, then refused as a sum of shares).
        if (ownShares && family === "length" && !ofWhole && g.do === "bracket" && marks.length > 1 && !oneWholeOf(marks) && !n.sign) {
          const fixed = asRange(g.note, n, marks);
          throw new GestureRefusal(`gestures[${i}].note`, `states ${n.raw}, but ${marks.length} rows that are each a share of their own base add up to no figure: state their range instead: write "${fixed}"`, {
            set: { index: i, field: "note", value: fixed },
          });
        }
        // A drawn figure off by a power of a thousand is a unit slip in beat.mjs (rows divided by 1e9, the note's own
        // figure read raw): "27062905945,0 %" for a share the donut draws as 27,1 % was dropped three times, then the
        // craft stopped (sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-09). Name the factor; hand back the drawn one.
        if (Math.abs(best - n.value) > Math.abs(n.value) * 0.5) {
          const drawn = own.map((x) => x * 10 ** scale).filter((d) => Number.isFinite(d) && d !== 0);
          for (const k of [3, 6, 9, 12, -3, -6, -9, -12]) {
            const hit = drawn.find((d) => Math.abs(n.value / (d * 10 ** k) - 1) < 0.01);
            if (hit === undefined) continue;
            const fixed = g.note.slice(0, n.index) + formatLike(n, hit) + g.note.slice(n.index + n.raw.length);
            throw new GestureRefusal(
              `gestures[${i}].note`,
              `states ${n.raw}, 1e${Math.abs(k)} times ${k > 0 ? "" : "smaller than "}${formatLike(n, hit)}, which this ${g.do} draws: a figure beat.mjs computes for the note is not scaled like the rows (one is read raw from the column, the rows are divided by 1e${Math.abs(k)}) — scale it as the rows are; a value that works: ${fixed}`,
              { set: { index: i, field: "note", value: fixed } },
            );
          }
        }
        if (Math.abs(best - n.value) > Math.abs(n.value) * 0.5)
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `states ${n.raw}, which nothing this ${g.do} draws comes near${own.length ? ` (${[...new Set(own.map((x) => formatLike(n, x * 10 ** scale)))].slice(0, 4).join(", ")})` : ""}: drop the note, or check the rows the gesture acts on${marks.length ? ` — or let the kit print ${marks[0]}'s reading: write {value:${marks[0]}} where the number stands` : ""}`,
            { set: { index: i, field: "note", value: undefined } },
          );
        const fixed = g.note.slice(0, n.index) + formatLike(n, best) + g.note.slice(n.index + n.raw.length);
        // The nearest drawn figure, when another figure of the note already reads it, only repeats that one: a list of
        // seven false rates was rewritten into five 0.72s, still false (sealed2-fr-korea-lowest run i). The note goes.
        if (stated.some((o) => o !== n && matches(o, best)))
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `states ${n.raw}, which none of the rows this ${g.do} draws gives, and its nearest drawn figure (${formatLike(n, best)}) is already another figure of the note: drop the note, or state the figures of the rows it acts on`,
            { set: { index: i, field: "note", value: undefined } },
          );
        // A fix equal to the note is no fix: the figure is drawn, but not as the kind of figure the note says.
        if (fixed === g.note)
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `states ${n.raw}${n.percent ? " as a percentage" : ""}, and this ${g.do} draws ${n.raw} only as ${n.percent ? "a figure in the rows' own unit" : "a percentage"}: drop the note, or state a figure of its rows`,
            { set: { index: i, field: "note", value: undefined } },
          );
        throw new GestureRefusal(
          `gestures[${i}].note`,
          `states ${n.raw}, but the drawn rows give ${formatLike(n, best)} for this ${g.do}: write "${fixed}"`,
          { set: { index: i, field: "note", value: fixed } },
        );
      }
      // A figure written right after a mark's name is that mark's figure. "Albanie : 99,9 % de nucléaire ; Islande :
      // 99,9 % d'hydraulique" passed (gx-heatmap-matrix, Qwen3.5-9B, 2026-11-14): 99,9 is Iceland's hydro, a figure the
      // compare draws, on a row that draws 0. A cell mark ("Albanie · Nucléaire") is named by its row.
      if (marks.length > 1) {
        const labelOf = (m) => String(m).split(" · ")[0];
        const labels = marks.map(labelOf);
        const at = marks
          .map((m, k) => ({ m, k, i: labels.filter((l) => l === labels[k]).length === 1 ? nameAt(read, labels[k], labels) : -1 }))
          .filter((x) => x.i >= 0)
          .sort((a, b) => a.i - b.i);
        const figuresOf = (m) => [valueOf.get(m), ...(claim.facts?.[m] ?? [])].filter(Number.isFinite);
        const hit = (n, f) => matches(n, f) || matches(n, f * 10 ** scale);
        for (const [j, x] of at.entries()) {
          const end = at[j + 1]?.i ?? read.length;
          const first = stated.find((n) => n.index > x.i + labels[x.k].length - 1 && n.index < end);
          if (!first || figuresOf(x.m).some((f) => hit(first, f))) continue;
          if (!marks.some((o) => o !== x.m && figuresOf(o).some((f) => hit(first, f)))) continue;
          // "… des États-Unis : +5,0 ans contre +2,5": the mark's own figure follows in its span, set against another's.
          if (stated.some((n) => n !== first && n.index > first.index && n.index < end && figuresOf(x.m).some((f) => hit(n, f)))) continue;
          const own = valueOf.get(x.m);
          const fixed = g.note.slice(0, first.index) + formatLike(first, own) + g.note.slice(first.index + first.raw.length);
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `writes ${first.raw} after ${labels[x.k]}, but ${x.m} draws ${formatLike(first, own)} — ${first.raw} is another mark's figure: write "${fixed}"`,
            { set: { index: i, field: "note", value: fixed } },
          );
        }
      }
      // A compare's note states each mark's own figure once. "+119 TWh contre +119 TWh pour la France" passed
      // (gx-stacked-bar, the 12B, 2026-11-14): Spain's 119 twice, France's 50 never — each figure was one the compare
      // draws, and France's name stands after its figure, where the check above does not look.
      if (g.do === "compare" && marks.length > 1) {
        const figuresOf = (m) => [valueOf.get(m), ...(claim.facts?.[m] ?? [])].filter(Number.isFinite);
        const hit = (n, f) => matches(n, f) || matches(n, f * 10 ** scale);
        const owners = stated
          .map((n) => ({ n, of: marks.filter((m) => figuresOf(m).some((f) => hit(n, f))) }))
          .filter((x) => x.of.length > 0);
        if (owners.length === marks.length && owners.every((x) => x.of.length === 1)) {
          const missing = marks.filter((m) => !owners.some((x) => x.of[0] === m) && Number.isFinite(valueOf.get(m)));
          const twice = owners.find((x, j) => owners.slice(0, j).some((y) => y.of[0] === x.of[0]));
          if (missing.length && twice) {
            const own = valueOf.get(missing[0]);
            const fixed = g.note.slice(0, twice.n.index) + formatLike(twice.n, own) + g.note.slice(twice.n.index + twice.n.raw.length);
            throw new GestureRefusal(
              `gestures[${i}].note`,
              `states ${twice.n.raw} twice, ${twice.of[0]}'s figure, and never ${missing[0]}'s ${formatLike(twice.n, own)}: write "${fixed}"`,
              { set: { index: i, field: "note", value: fixed } },
            );
          }
        }
      }
      // A region the note names is the set its rank word is about: "Lowest in Europe" on a map that draws Europe's
      // neighbours too (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26: Cyprus refused because Iran ranks below it).
      const among = marks.length === 1 ? rowsInRegionOf(g.note, rows, marks[0]) : rows;
      const rankIn_ = among === rows ? rankOf : new Map([...among].sort((a, b) => b.value - a.value).map((r, j) => [r.name, j + 1]));
      // A box's rank is of the statistic its note names, which the position family reads (stat-words.mjs rankRefusal).
      const ranks = marks.length === 1 && ["name", "annotate", "highlight"].includes(g.do) && !rows.some((r) => r.stats);
      const compound = ranks ? compoundRank(g.note) : undefined;
      if (compound) {
        const rank = rankIn_.get(marks[0]);
        if (rank !== (compound.low ? among.length - compound.k + 1 : compound.k))
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `calls ${marks[0]} the ${compound.raw}, but ${marks[0]} ranks ${rank} of ${among.length}: drop the words, or write the note on the row that is`,
            { set: { index: i, field: "note", value: g.note.replace(compound.raw, "").replace(/\s{2,}/g, " ").replace(/[\s:,;]+$/, "").trim() } },
          );
      }
      const ranked = compound ? g.note.replace(compound.raw, "") : g.note;
      if (ranks)
        for (const [word, holds, said] of RANK_WORDS) {
          // A rank word may speak of another column the row is ranked by ("the most beds", raw, beside a rate).
          const columns = Math.max(0, ...rows.map((r) => claim.facts?.[r.name]?.length ?? 0));
          const rankIn = (c) => 1 + among.filter((r) => (claim.facts?.[r.name]?.[c] ?? -Infinity) > (claim.facts?.[marks[0]]?.[c] ?? -Infinity)).length;
          if (!word.test(ranked) || holds(rankIn_.get(marks[0]), among.length) || Array.from({ length: columns }, (_, c) => rankIn(c)).some((r) => holds(r, among.length))) continue;
          const actual = [...rankIn_].find(([, r]) => (said === "the highest" ? r === 1 : said === "the lowest" ? r === among.length : r === ["second", "third", "fourth"].indexOf(said) + 2));
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `calls ${marks[0]} ${said}, but ${marks[0]} ranks ${rankIn_.get(marks[0])} of ${among.length}${actual ? ` and ${actual[0]} is ${said}` : ""}: drop the word, or write the note on ${actual ? actual[0] : "that row"}`,
            { set: { index: i, field: "note", value: g.note.replace(word, "").replace(/\s{2,}/g, " ").trim() } },
          );
        }
      // A rank word on a named holder ("Janvier", a month of days) ranks the holder among its siblings: by their sum
      // when the marks add up, by their mean when they do not. "Janvier, mois le plus chaud" passed on a month 11th of 12.
      const holderKey = typeof g.mark === "string" && marks.length > 1 ? ["series", "key", "group"].find((k) => marks.every((m) => rows.find((r) => r.name === m)?.[k] === g.mark)) : undefined;
      if (holderKey && ["name", "annotate", "highlight"].includes(g.do)) {
        const groups = new Map();
        for (const r of rows) if (r[holderKey] !== undefined && Number.isFinite(r.value)) groups.set(String(r[holderKey]), [...(groups.get(String(r[holderKey])) ?? []), r.value]);
        const score = (vs) => vs.reduce((s, v) => s + v, 0) / (additive ? 1 : vs.length);
        const order = [...groups].map(([k, vs]) => [k, score(vs)]).sort((a, b) => b[1] - a[1]).map(([k]) => k);
        const rank = order.indexOf(g.mark) + 1;
        for (const [word, holds, said] of RANK_WORDS) {
          if (groups.size < 2 || rank < 1 || !word.test(g.note) || holds(rank, order.length)) continue;
          const actual = said === "the highest" ? order[0] : said === "the lowest" ? order.at(-1) : order[["second", "third", "fourth"].indexOf(said) + 1];
          throw new GestureRefusal(
            `gestures[${i}].note`,
            `calls ${g.mark} ${said}, but ${g.mark} ranks ${rank} of ${order.length}${actual ? ` and ${actual} is ${said}` : ""}: drop the word, or write the note on ${actual ?? "that one"}`,
            actual ? { set: { index: i, field: "mark", value: actual } } : { set: { index: i, field: "note", value: g.note.replace(word, "").replace(/\s{2,}/g, " ").trim() } },
          );
        }
      }
      if (ratio !== undefined)
        for (const [word, x] of RATIO_WORDS) {
          if (!word.test(g.note)) continue;
          const more = /\bmore than\b/i.test(g.note);
          const less = /\b(less|fewer) than\b/i.test(g.note);
          const holds = more ? ratio > x : less ? ratio < x : Math.abs(ratio - x) <= x * 0.1;
          if (!holds)
            throw new GestureRefusal(
              `gestures[${i}].note`,
              `says ${g.note.match(word)[0]}, but ${marks[0]} is ${ratio.toFixed(2)} times the other: state the ratio as a number`,
              { set: { index: i, field: "note", value: `${ratio.toFixed(1)} times` } },
            );
        }
    }

    // claim: the gesture touches the takeaway's entity or comparison, or states one of its figures
    const touches = [...marks, ...of].some((m) => entities.has(m));
    const statesFigure = own.some((f) => takeawayFigures.some((t) => Math.abs(t - f) <= Math.max(0.5, Math.abs(t) * 0.005)));
    const wholeChart = WHOLE_CHART.has(g.do) || (g.do === "count" && !marks.length);
    // A whole-chart gesture serves a takeaway that names no drawn row when another gesture states one of its figures.
    const listStatesFigure = gestures.some((h) => figuresIn(h?.note).some((n) => takeawayFigures.some((t) => Math.abs(t - n.value) <= Math.max(0.5, Math.abs(t) * 0.005))));
    if (!touches && !statesFigure && !(wholeChart && (entities.size || listStatesFigure)))
      throw new GestureRefusal(
        `gestures[${i}]`,
        entities.size
          ? `${g.do} on ${[...marks, ...of].join(", ") || "nothing"} does not serve the takeaway, which is about ${[...entities].join(", ")}: drop it, or act on those rows`
          : // A takeaway about a set ("the 6 countries above 20 t") names no row: the set is one gesture stating its figure.
            `${g.do} on ${[...marks, ...of].join(", ") || "nothing"} does not serve the takeaway, which names no drawn row: act on the set it is about in ONE gesture (mark: [every row of the set]) whose note states one of its figures (${takeawayFigures.join(", ") || "its count"}), or drop it`,
        { remove: i },
      );

    // A set beside a reference line is read as one side of it. A set the size of one side that is not that side was
    // typed by hand (T8: the thinking beeswarm's six over 20 t, five of them under the line, passed every other gate).
    const line = gestures.find((h) => h?.do === "reference" && h.axis !== "x" && Number.isFinite(Number(h.value)));
    if (line && ["highlight", "filter"].includes(g.do) && marks.length > 1 && !of.length) {
      const v = Number(line.value);
      const named = (keep) => rows.filter((r) => Number.isFinite(r.value) && keep(r.value)).map((r) => r.name);
      const sides = [["above", named((x) => x > v)], ["at or above", named((x) => x >= v)], ["below", named((x) => x < v)], ["at or below", named((x) => x <= v)]];
      const set = new Set(marks);
      const same = (side) => side.length === set.size && side.every((m) => set.has(m));
      const sized = sides.find(([, side]) => side.length === set.size && side.length < rows.length);
      // The k highest or lowest rows are a set the ranking computes, not a hand-typed copy of a side ("Cyprus and
      // Hungary, at the bottom" beside a line at 45, sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26).
      const ranked = [...rows].filter((r) => Number.isFinite(r.value)).sort((a, b) => b.value - a.value).map((r) => r.name);
      const end = (names) => names.length === set.size && names.every((m) => set.has(m));
      if (sized && !sides.some(([, side]) => same(side)) && !end(ranked.slice(0, set.size)) && !end(ranked.slice(-set.size))) {
        const [where, side] = sized;
        const stray = marks.filter((m) => !side.includes(m));
        throw new GestureRefusal(
          `gestures[${i}].marks`,
          `holds ${set.size} rows beside the reference line at ${v}, but ${stray.join(", ")} ${stray.length > 1 ? "are" : "is"} not ${where} ${v}: the ${side.length} rows ${where} ${v} are ${JSON.stringify(side)} — pass the set the beat computes, not a list typed by hand`,
          { set: { index: i, field: "marks", value: side } },
        );
      }
    }

    // change and conflicts
    const signature = JSON.stringify([g.do, [...marks].sort(), g.of === "whole" ? "whole" : [...of].sort(), g.value ?? null]);
    if (seen.has(signature))
      throw new GestureRefusal(`gestures[${i}]`, `repeats gestures[${seen.get(signature)}] and changes nothing in the picture: drop it`, { remove: i }, { safe: true });
    seen.set(signature, i);
    if (g.do === "rescale" && rescaled)
      throw new GestureRefusal(`gestures[${i}]`, `a second rescale moves the one scale twice: drop it`, { remove: i });
    if (g.do === "rescale" && compared)
      throw new GestureRefusal(
        `gestures[${i}]`,
        `rescales after a comparison, so the shots being compared stand on two scales (no-float-baseline-rescale): drop it, or move it before the comparison`,
        { remove: i },
      );
    if (g.do === "rescale") rescaled = true;
    if (g.do === "compare" || g.do === "bracket") compared = true;
    if ((g.do === "name" || g.do === "annotate") && g.note !== undefined) {
      if (noted.has(marks[0]))
        throw new GestureRefusal(`gestures[${i}]`, `${marks[0]} already carries a note; two notes on one row collide: drop this one`, { remove: i });
      noted.add(marks[0]);
    }

    // `of` resolved to its rows, so a scheduler splitting marks into own and of counts the rows a listed string named.
    // Last of a compare's checks: a note another check rewrites is named once it is right ("since peak" → "since 2015").
    // A compare draws the other row's length under its subject, and only its words say whose it is: "vs. 0.80" laid
    // Saint Barthelemy under Macao with no name (sealed2-fr-korea-lowest run n, 12B, 2026-11-25).
    // A line's note is not drawn at its point, and its readings are named "2023 · France": the words name what sets
    // the two readings apart. Two series are both named ("2023 : 1,64, 2023 : 1,20" named the year twice and neither
    // country, sealed2-fr-france-italie, 12B, 2026-11-25); one series' accent already says its own time.
    const timed = family === "time" && marks.length === 2 && !ofWhole && !of.length;
    if (g.do === "compare" && ((family === "length" && !ofWhole && against.length === 1) || timed)) {
      const field = typeof g.card === "string" && g.card.trim() && !(typeof g.note === "string" && g.note.trim()) ? "card" : "note";
      const text = typeof g[field] === "string" ? g[field].trim() : "";
      const words = [g.note, ...[g.card ?? []].flat()].filter(Boolean).join(" ");
      let unnamed;
      if (timed) {
        const [a, b] = marks.map((m) => rows.find((r) => r.name === m));
        const parts = !a || !b ? [] : a.series !== b.series ? [a.series, b.series] : a.key !== b.key ? [b.key] : [];
        unnamed = parts.filter((p) => !rowsNamedIn(words, [{ name: String(p) }]).length);
      } else {
        const named = rowsNamedIn(words, rows);
        unnamed = against.filter((m) => !named.includes(m) && !inflectedIn(words, m, rows, claim.language));
      }
      // Only words already written are completed: a still plate drops a second note on a row, and naming an empty one
      // would put it back, turn after turn.
      if (unnamed.length && text) {
        // A name goes beside the figure that is its reading, or with its reading when the note never writes it: "South
        // Korea vs. 0.720 (Saint Barthelemy)" gave Saint Barthelemy South Korea's 0.720 (sealed2-fr-korea-lowest seeded,
        // 12B, 2026-11-26). A line's readings are named by series and year, which the end of its note already does.
        let value = text;
        if (timed) value = `${text} (${unnamed.join(", ")})`;
        else {
          const stated = figuresIn(text);
          const tail = [];
          for (const u of unnamed) {
            const v = valueOf.get(u);
            // Only a closing reading takes the bare name: one inserted mid-note makes the next figure read as its own.
            const last = figuresIn(value).at(-1);
            if (!tail.length && last && Number.isFinite(v) && matches(last, v) && /^\s?(%|per ?cent|pour ?cent)?[\s.!)]*$/i.test(value.slice(last.index + last.raw.length)))
              value = `${value} (${u})`;
            // A year in brackets is read as the reading's date wherever it stands: "στα 363,0 δισ. … (2025 363,0)"
            // printed the figure twice (sealed6-gr-debt-change, Qwen3.5-9B, read 2026-12-11).
            else if (/^\d{4}$/.test(u) && Number.isFinite(v) && figuresIn(value).filter((n) => matches(n, v)).length === 1) {
              const said = figuresIn(value).find((n) => matches(n, v));
              value = `${value.slice(0, said.index + said.raw.length)} (${u})${value.slice(said.index + said.raw.length)}`;
            } else if (Number.isFinite(v)) {
              const places = stated.length ? Math.max(...stated.map((n) => n.decimals)) : Math.min(2, decimalsOf(v));
              const reading = Math.abs(v) >= 100 && !stated.some((n) => n.decimals) ? String(Math.round(v)) : v.toFixed(places);
              tail.push(`${u} ${stated.some((n) => n.separator === "," && n.decimals) ? reading.replace(".", ",") : reading}`);
            } else tail.push(u);
          }
          if (tail.length) value = `${value} (${tail.join(", ")})`;
        }
        const what = timed ? `compares ${marks.join(" with ")}, and its words never name ${unnamed.join(", ")}: a reader cannot tell which reading is which` : `lays ${unnamed.join(", ")} under ${marks[0]}, and its words never name ${unnamed.length > 1 ? "them" : "it"}: a reader cannot tell whose bar it is`;
        throw new GestureRefusal(`gestures[${i}].${field}`, `the compare ${what}. Name ${unnamed.length > 1 ? "them" : "it"}: ${field}: ${JSON.stringify(value)}`, {
          set: { index: i, field, value },
        }, { safe: true });
      }
    }
    out.push({ ...g, marks: [...marks, ...of], ...(of.length ? { of } : {}), figures: own, ...(subject !== undefined ? { subject } : {}) });
  });

  // A set subject in one picture: a highlight of part of it leaves the rest of the subject grey beside it. A web page
  // rests on one picture too, its controls after it (sealed3-ur-world-map: India grey at rest under a title printing
  // its figure). A scrolly's cards may each take their own row.
  if (isSet && format !== "scrolly") {
    const lit = new Set(out.filter((g) => g.do === "highlight").flatMap((g) => g.marks));
    const first = out.findIndex((g) => g.do === "highlight" && g.marks.some((m) => ofSubject.includes(m)));
    if (first >= 0 && ofSubject.some((m) => !lit.has(m))) {
      const { mark, ...rest } = gestures[first];
      const marks = [...ofSubject, ...out[first].marks.filter((m) => !ofSubject.includes(m))];
      throw new GestureRefusal(
        `gestures[${first}].marks`,
        `the subject is ${ofSubject.join(", ")} together, and this highlight leaves ${ofSubject.filter((m) => !lit.has(m)).join(", ")} grey: highlight all of them`,
        { set: { index: first, value: { ...rest, marks } } },
        { safe: true },
      );
    }
  }

  // format limits on the whole list
  if (format === "video") {
    if (gestures.length < 3) {
      const has = (d) => gestures.some((g) => g.do === d);
      // A count only where values add up; elsewhere a highlight of the subject fills the event.
      const gesture = !has("pull-back") ? { do: "pull-back" } : !has("reveal") ? { do: "reveal" } : additive ? { do: "count" } : { do: "highlight", mark: [...entities][0] ?? rows[0].name };
      const at = gesture.do === "pull-back" ? gestures.length : 0;
      throw new GestureRefusal(
        "gestures",
        `a video takes exactly three gestures (reveal, subject, conclusion); this list has ${gestures.length}: add ${3 - gestures.length}, e.g. ${gesture.do}`,
        { add: { at, gesture } },
      );
    }
    if (gestures.length > 3)
      throw new GestureRefusal(`gestures[3]`, `a video takes exactly three gestures; drop this fourth one`, { remove: 3 }, { safe: true });
    if (HIDES_THE_WHOLE.has(gestures[2].do))
      throw new GestureRefusal(
        `gestures[2]`,
        `a video's conclusion shows the whole chart, and ${gestures[2].do} hides part of it: make the third gesture pull-back`,
        { set: { index: 2, value: { do: "pull-back" } } },
      );
  }
  if (format === "web" && gestures.every((g) => WEB_RESTING.has(g.do))) {
    const subject = [...entities][0] ?? rows[0].name;
    const v = valueOf.get(subject);
    const bracket = additive && !ownShares && allowed.includes("bracket");
    throw new GestureRefusal(
      "gestures",
      `a web page needs at least one gesture a reader asks for (${allowed.filter((d) => !WEB_RESTING.has(d)).join(", ")}); every gesture here rests on the page`,
      // The fix is a control this family draws: a bracket only where values add up, else a filter on the subject.
      { add: { at: gestures.length, gesture: bracket ? { do: "bracket", mark: subject, of: "whole", note: `${v} of ${whole}` } : { do: "filter", marks: [subject] } } },
      // A filter on the subject states no figure and loses nothing the beat wrote: the harness adds it (sealed2-wp-
      // europe-map, Qwen3.5-9B, 2026-11-26: four highlights, the same refusal three times). A bracket states a sum,
      // which shares of their own base do not have: the beat writes that one.
      { safe: !bracket },
    );
  }
  return { gestures: out, whole, entities: [...entities] };
}

export { FAMILY_GESTURES };

/**
 * The model's list with every refusal's fix applied until the core accepts it: the gesture kit never fails on its
 * staging. The composition stays the model's — a fix corrects a figure, a mark or a format count, or drops the
 * gesture the refusal names; it never proposes a sequence. Each repair is returned so a run can report what code
 * corrected. Refuses only when no accepted list is reached within `steps` (never seen on the eval rows).
 */
export function repairGestures({ gestures, steps = 12, ...input }) {
  let list = structuredClone(gestures ?? []);
  const repairs = [];
  for (let step = 0; step <= steps; step++) {
    try {
      strictly(() => validateGestures({ ...input, gestures: list }));
      return { gestures: list, repairs };
    } catch (error) {
      if (!(error instanceof GestureRefusal)) throw error;
      repairs.push(error.message);
      list = applyFix(list, error.fix);
    }
  }
  throw new GestureRefusal("gestures", `no accepted list within ${steps} repairs: ${repairs.at(-1)}`, { remove: 0 });
}

/**
 * The row that takes the accent when no gesture highlights one: the first row a gesture acts on (a compare or
 * bracket names its subject first). A 12B scrolly bracketed and compared Lisboa with no highlight, and every bar
 * stayed grey: doctrine's one accent carries the argument, so the subject is never left without it.
 */
export function implicitAccent(gestures) {
  const subject = gestures.find((g) => g.subject !== undefined)?.subject;
  if (subject !== undefined) return gestures.some((g) => g.do === "highlight" && g.marks.includes(subject)) ? undefined : subject;
  if (gestures.some((g) => g.do === "highlight")) return undefined;
  return gestures.find((g) => g.marks?.length)?.marks[0];
}

/**
 * Where a note's figure is missing: a sign followed by no number ("+ pour", "+TWh"), or a unit no number precedes
 * ("part de TWh"). A unit named as a unit ("en TWh", "in %") is no hole. Positions are in insertion order, left first.
 */
/** A note is literal text: an expression written into it (fr(x.parts[ADDED]), ${…}) is removed, leaving the hole. */
export function withoutCode(text, mark = "") {
  return text
    .replace(/\$\{[^}]*\}/g, mark)
    .replace(/[A-Za-z_$][\w$]*(?:\.[\w$]+)*(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|\[[^\]]*\])(?:\.[\w$]+|\([^()]*\)|\[[^\]]*\])*/g, mark)
    // A value the beat never found prints as null, undefined or NaN where its figure stands (sealed2-wp-europe-map,
    // Qwen3.5-9B, 2026-11-26: "Iceland, null %").
    .replace(/(?<![\p{L}\p{N}_$.])(null|undefined|NaN)(?![\p{L}\p{N}_$])/gu, mark);
}

export function noteHoles(text) {
  const holes = [];
  for (const m of text.matchAll(/(?<![\p{L}\p{N}])[+−](?!\s*\d)/gu)) holes.push({ at: m.index + 1, pad: /^[+−]\s/u.test(text.slice(m.index)) ? "" : " " });
  const UNIT = /(?<=^|[\s(])(TWh|GWh|MWh|kWh|GW|MW|kW|Gt|Mt|km²|%)(?=$|[\s.,;:)])/gu;
  for (const m of text.matchAll(UNIT)) {
    const before = text.slice(0, m.index).trimEnd();
    if (/[\d+−]$/u.test(before) || /(^|\s)(en|in|par|per|des|of|the|la|le|l’|l')$/iu.test(before)) continue;
    holes.push({ at: m.index, pad: " " });
  }
  return holes.sort((a, b) => a.at - b.at);
}

/**
 * A `hooks.refuse` for a plate that prints every drawn bar's value beside it: a note that says only that bar's name and
 * reading is said twice in a row, so it is dropped (an annotate goes whole), the ring kept. sealed2-wp-rwanda-top seeded
 * (12B on Osaurus, 2026-11-26): "Cuba 55.7 %" printed beside the value label "55.7 %".
 */
export function valueLabelEcho(rows, unit = "") {
  const valueOf = new Map(rows.map((r) => [r.name, r.value]));
  return (g, { marks, index: i }) => {
    if (typeof g.note !== "string" || !marks?.length || !["highlight", "name", "annotate"].includes(g.do)) return;
    const values = marks.map((m) => valueOf.get(m));
    if (values.some((v) => !Number.isFinite(v))) return;
    const figures = figuresIn(g.note);
    const isValue = (n, v) => Math.abs(n.value - v) <= 0.5 * 10 ** -n.decimals + 1e-9;
    if (!figures.length || !figures.every((n) => values.some((v) => isValue(n, v))) || !values.every((v) => figures.some((n) => isValue(n, v)))) return;
    let rest = g.note;
    for (const n of [...figures].sort((a, b) => b.index - a.index)) rest = rest.slice(0, n.index) + rest.slice(n.index + n.raw.length);
    const said = new Set(`${marks.join(" ")} ${unit} per cent pour procent and et und y e`.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
    if (rest.toLowerCase().split(/[^\p{L}]+/u).some((w) => w && !said.has(w))) return;
    throw new GestureRefusal(
      `gestures[${i}].note`,
      `the note says only what ${marks.join(", ")}'s value label prints beside it: drop the note`,
      g.do === "annotate" ? { remove: i } : { set: { index: i, field: "note", value: undefined } },
      { safe: true },
    );
  };
}

/**
 * A `refuse` hook for a kit that prints each bar's value beside it: a note figure that is one bar's reading rounded
 * shorter than its label is written at the label's decimals. The labels printed "0.801" so that 0.717 and 0.720 read
 * apart, and a compare's note said "Next lowest: 0.80" beside it (sealed2-fr-korea-lowest seeded, 12B, 2026-11-26).
 * `label(v)` is the text a bar's value label prints. A figure two bars round to alike, or a bound, is left as written.
 */
export function labelPrecision(rows, label) {
  const values = [...new Set(rows.map((r) => r.value).filter(Number.isFinite))];
  const isValue = (n, v) => Math.abs(n.value - v) <= 0.5 * 10 ** -n.decimals + 1e-9;
  const valueOf = new Map(rows.map((r) => [r.name, r.value]));
  return (g, { index: i, marks = [] }) => {
    if (typeof g.note !== "string") return;
    // The gesture's own bars first: "(Hong Kong 0.72, Macao 0.66)" — 0.72 is Hong Kong's 0.717 here, not South Korea's 0.720.
    const own = marks.map((m) => valueOf.get(m)).filter(Number.isFinite);
    let fixed = g.note;
    const said = [];
    for (const n of [...figuresIn(g.note)].sort((a, b) => b.index - a.index)) {
      if (!n.decimals || n.exp || n.grouped) continue;
      if ([BOUND_ABOVE, BOUND_BELOW].some((re) => re.test(g.note.slice(Math.max(0, n.index - 30), n.index)))) continue;
      const mine = [...new Set(own.filter((v) => isValue(n, v)))];
      const hits = mine.length ? mine : values.filter((v) => isValue(n, v));
      if (hits.length !== 1) continue;
      const v = hits[0];
      // Read the label's decimals by writing the reading in the note's own marks: "0,801" alone reads as a thousands group.
      const shown = String(label(v));
      const decimals = [6, 5, 4, 3, 2, 1].find((d) => d > n.decimals && shown.includes(formatLike({ ...n, decimals: d }, v)));
      if (!decimals) continue;
      const text = formatLike({ ...n, decimals }, v);
      fixed = fixed.slice(0, n.index) + text + fixed.slice(n.index + n.raw.length);
      said.unshift(`${n.raw} where the value label prints ${text}`);
    }
    if (fixed === g.note) return;
    throw new GestureRefusal(`gestures[${i}].note`, `says ${said.join(", ")}: write "${fixed}"`, { set: { index: i, field: "note", value: fixed } }, { safe: true });
  };
}

/** Two `refuse` hooks asked in turn: the first refusal stands. */
export const bothHooks = (...hooks) => (g, ctx) => hooks.forEach((h) => h?.(g, ctx));
