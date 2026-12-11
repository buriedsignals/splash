// A group's note that names a statistic states that statistic. A box plot draws five figures per row, so "median 33.4"
// passed on the row's first quartile, and the core's nearest drawn figure offered it (2026-12-10). Pure, browser-safe.
import { figuresIn, formatLike } from "./gesture-core.mjs";

// The stories' languages, accents dropped. Only a statistic's own name: "highest" alone ranks rows, which the core reads.
const WORDS = [
  ["median", /median|mediaan|διαμεσ/g],
  ["max", /maxim|massim|μεγιστ|hochstwert|highest (?:value|reading)|valeur (?:la )?plus (?:haute|elevee)|plus haute valeur|hochste[rn]? wert|valor mas alto|valor mais alto|valore piu alto|hoogste waarde|najwyzsza wartosc|υψηλοτερη τιμη/g],
  ["min", /minim|ελαχιστ|tiefstwert|lowest (?:value|reading)|valeur (?:la )?plus basse|plus basse valeur|niedrigste[rn]? wert|valor mas bajo|valor mais baixo|valore piu basso|laagste waarde|najnizsza wartosc|χαμηλοτερη τιμη/g],
];
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ").replace(/ł/g, "l");

// What a box's middle line is called where a note says "mean": [written, said], each in its own case.
const MEAN_WORDS = [
  [/μέση[ςσ]\s+τιμή[ςσ]/giu, "διαμέσου"], [/μέση\s+τιμή/giu, "διάμεσος"], [/μέσο[ςσ]\s+όρο[ςσ]/giu, "διάμεσος"], [/μέσου\s+όρου/giu, "διαμέσου"], [/μέσο\s+όρο/giu, "διάμεσο"],
  [/(?<!\p{L})(?:an?\s+)average(?!\p{L})/giu, "a median"], [/(?<!\p{L})(?:average|mean)(?!\p{L})/giu, "median"],
  [/(?<!\p{L})moyenne(?!\p{L})/giu, "médiane"], [/(?<!\p{L})(?:Mittelwert|Durchschnitt)(?!\p{L})/gu, "Median"],
  [/(?<!\p{L})el\s+promedio(?!\p{L})/giu, "la mediana"], [/(?<!\p{L})promedio(?!\p{L})/giu, "mediana"], [/(?<!\p{L})m[eé]dia(?!\p{L})/giu, "mediana"],
  [/(?<!\p{L})het\s+gemiddelde(?!\p{L})/giu, "de mediaan"], [/(?<!\p{L})gemiddelde(?!\p{L})/giu, "mediaan"],
  [/(?<!\p{L})średnia(?!\p{L})/giu, "mediana"], [/(?<!\p{L})średniej(?!\p{L})/giu, "mediany"], [/(?<!\p{L})średnią(?!\p{L})/giu, "medianę"],
];
const SLOT = /\{value(?::[^{}]*)?\}/gu;

/** `text` up to a figure or a placeholder, from the one before it: the words that say which statistic it is. */
const wordsBefore = (text, at) => {
  const before = text.slice(0, at);
  const cut = Math.max(...[...before.matchAll(/\{[^{}]*\}|\d+(?:[.,]\d+)*/gu)].map((m) => m.index + m[0].length), 0);
  return { from: cut, words: before.slice(cut) };
};

/** The statistic the words before position `at` name: "max", "min", or the median the box's line draws. A figure with
 *  none of its own reads by its clause's: "maximum 42.6 against 40.4". */
export function statNamedAt(text, at) {
  const { from, words } = wordsBefore(text, at);
  const said = fold(words);
  const own = WORDS.find(([, re]) => said.search(re) >= 0)?.[0];
  if (own) return own;
  if (from === 0 || /[;·:,.]\s|[·]/.test(words)) return "median";
  const before = [...text.slice(0, from).matchAll(/\{[^{}]*\}|\d+(?:[.,]\d+)*/gu)].at(-1);
  return before ? statNamedAt(text, before.index) : "median";
}

const END = "\\p{L}*";
const HIGH = new RegExp(`(?<!\\p{L})(?:highest|largest|hottest|warmest|plus (?:haut|eleve|grand|chaud)${END}|(?:zweit|dritt|viert)?(?:hochst|grosst)${END}|mas (?:alt|elevad)${END}|mais (?:alt|elevad)${END}|piu (?:alt|elevat)${END}|hoogst${END}|najwyzsz${END}|υψηλοτερ${END}|μεγαλυτερ${END})(?!\\p{L})`, "u");
const LOW = new RegExp(`(?<!\\p{L})(?:lowest|smallest|coolest|coldest|plus (?:bas|faible|froid|petit)${END}|(?:zweit|dritt|viert)?(?:niedrigst|tiefst)${END}|mas baj${END}|mais baix${END}|piu bass${END}|laagst${END}|najnizsz${END}|χαμηλοτερ${END}|μικροτερ${END})(?!\\p{L})`, "u");
const ORDINAL = [
  [2, /(?<!\p{L})(?:second|deuxiem|zweit|segund|tweed|drug|δευτερ)/u],
  [3, /(?<!\p{L})(?:third|troisiem|dritt|tercer|terceir|terz|derd|trzeci|τριτ)/u],
  [4, /(?<!\p{L})(?:fourth|quatriem|viert|cuart|quart|vierd|czwart|τεταρτ)/u],
];
// "higher than", in the languages that write a comparative as they write a superlative.
const THAN = /(?<!\p{L})(?:than|que|als|dan|niz|od|di|del|dell|απο|σε σχεση)(?!\p{L})/u;

/**
 * A note that ranks its row by a statistic ("the second highest median") when the row does not hold that rank: the note
 * that works states the reading instead. Equal readings share a rank. A note with two clauses on two statistics, a
 * comparison with another row, and "highest reading" (the row's own maximum) are left alone.
 * `row` and `field` are { name, median, max, min }.
 */
export function rankRefusal(note, row, field, language = "en") {
  const text = String(note ?? "").normalize("NFC");
  const said = fold(text);
  const kinds = WORDS.filter(([, re]) => said.search(re) >= 0).map(([k]) => k);
  const kind = kinds.includes("median") ? "median" : kinds.length === 1 ? kinds[0] : undefined;
  if (!kind || !row || !Number.isFinite(row[kind])) return undefined;
  const re = WORDS.find(([k]) => k === kind)[1];
  const rest = said.replace(re, (w) => " ".repeat(w.length));
  const high = HIGH.test(rest);
  if (high === LOW.test(rest) || THAN.test(rest)) return undefined;
  const k = ORDINAL.find(([, r]) => r.test(rest))?.[0] ?? 1;
  const rank = 1 + field.filter((r) => (high ? r[kind] > row[kind] : r[kind] < row[kind])).length;
  if (rank === k) return undefined;
  const at = said.search(re);
  const name = text.slice(at).match(/^\p{L}+/u)?.[0] ?? kind;
  const decimals = field.some((r) => !Number.isInteger(r[kind])) ? 1 : 0;
  const printed = row[kind].toLocaleString(language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return { kind, rank, of: field.length, fixed: `${name} ${printed}` };
}

/**
 * A note that calls a drawn median a mean, with the median's own name: the box draws no mean. A figure that is a row's
 * true mean keeps its word, and so does one that is no row's median (the note's other checks read it).
 * `rows` are { name, value, stats: { median, mean } }.
 */
export function medianForMean(note, rows) {
  const text = String(note ?? "").normalize("NFC");
  const near = (n, v) => Math.abs(n.value - v) <= 0.5 * 10 ** -n.decimals + 1e-9;
  const medians = [
    ...[...text.matchAll(SLOT)].map((m) => m.index),
    ...figuresIn(text).filter((n) => rows.some((r) => near(n, r.stats.median)) && !rows.some((r) => near(n, r.stats.mean))).map((n) => n.index),
  ].sort((a, b) => b - a);
  return medians.reduce((out, at) => {
    const { from, words } = wordsBefore(out, at);
    const said = MEAN_WORDS.reduce((s, [re, name]) => s.replace(re, (w) => (/^\p{Lu}/u.test(w) ? name[0].toUpperCase() + name.slice(1) : name)), words);
    return out.slice(0, from) + said + out.slice(at);
  }, text);
}

const AND = new Set(["and", "et", "und", "y", "e", "en", "i", "oraz", "και", "against", "versus", "vs", "contre", "gegenuber", "contro", "contra", "tegenover", "wobec", "εναντι"]);

/** Whether a compare's note states the two rows' medians and nothing else: the page prints both beside their names. */
export function onlyMedians(note, rows) {
  let text = String(note ?? "").normalize("NFC");
  for (const { name } of rows) text = text.split(name).join(" ");
  const figures = figuresIn(text);
  const near = (n, v) => Math.abs(n.value - v) <= 0.5 * 10 ** -n.decimals + 1e-9;
  if (!rows.every((r) => figures.some((n) => near(n, r.stats.median))) || !figures.every((n) => rows.some((r) => near(n, r.stats.median)))) return false;
  const words = fold(text).replace(/°\s?[cf]\b/g, " ").match(/\p{L}+/gu) ?? [];
  return words.every((w) => AND.has(w) || w.search(WORDS[0][1]) >= 0);
}

/** Whether a sentence calls a figure a median, in any of the stories' languages. */
export const saysMedian = (text) => fold(String(text ?? "")).search(WORDS[0][1]) >= 0;

/**
 * The first figure of `note` that its statistic's word misstates, with the note corrected; undefined when none is.
 * `rows` are the gesture's rows, `field` every drawn row, each { name, median, max, min, n }. A figure is read by the
 * word since the figure before it, else by the word that read that one ("median 35.0 against 36.4"). The median
 * governs a measure whose own name says maximum ("median daily maximum").
 */
export function statRefusal(note, rows, field = rows) {
  const first = oneRefusal(note, rows, field);
  // Every wrong figure of the note is corrected in what the refusal offers: run 6 copied a note with one left.
  for (let k = 0; first?.fixed && k < 6; k++) {
    const next = oneRefusal(first.fixed, rows, field);
    if (!next) break;
    first.fixed = next.fixed;
  }
  return first;
}

function oneRefusal(note, rows, field) {
  const text = String(note ?? "").normalize("NFC");
  if (!text || !rows.length) return undefined;
  // A row's name may hold digits ("1970s"): blanked at its place, it is no figure.
  let read = text;
  for (const { name } of [...field].sort((a, b) => b.name.length - a.name.length)) read = read.split(name).join(" ".repeat(name.length));
  const figures = figuresIn(read).filter((n) => !n.exp);
  const near = (n, v) => Math.abs(Math.abs(n.value) - Math.abs(v)) <= 0.5 * 10 ** -n.decimals + 1e-9;
  let kind;
  let from = 0;
  for (const n of figures) {
    const before = fold(read.slice(from, n.index));
    const word = WORDS.find(([, re]) => before.search(re) >= 0)?.[0];
    kind = word ?? kind;
    from = n.index + n.raw.length;
    if (!kind) continue;
    const own = rows.map((r) => r[kind]);
    const all = field.map((r) => r[kind]);
    const gaps = own.flatMap((a) => own.filter((b) => b !== a).flatMap((b) => [a - b, a / b, (a / b - 1) * 100]));
    const counts = [...rows.map((r) => r.n), rows.length, field.length];
    if ([...own, ...gaps, ...counts, Math.max(...all), Math.min(...all), Math.max(...all) - Math.min(...all)].some((v) => near(n, v))) continue;
    // The value that works: the statistic of the first row no other figure of the note states.
    const value = own.find((v) => !figures.some((o) => o !== n && near(o, v)));
    const fixed = value === undefined ? undefined : text.slice(0, n.index) + formatLike(n, value) + text.slice(n.index + n.raw.length);
    return { raw: n.raw, kind, fixed, row: rows[own.indexOf(value)]?.name };
  }
  return undefined;
}
