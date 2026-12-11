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

/** The statistic the words before position `at` name: "max", "min", or the median the box's line draws. */
export function statNamedAt(text, at) {
  const said = fold(wordsBefore(text, at).words);
  return WORDS.find(([, re]) => said.search(re) >= 0)?.[0] ?? "median";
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

const AND = new Set(["and", "et", "und", "y", "e", "en", "i", "oraz", "και"]);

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
