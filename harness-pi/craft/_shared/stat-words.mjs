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

/** Whether a sentence calls a figure a median, in any of the stories' languages. */
export const saysMedian = (text) => fold(String(text ?? "")).search(WORDS[0][1]) >= 0;

/**
 * The first figure of `note` that its statistic's word misstates, with the note corrected; undefined when none is.
 * `rows` are the gesture's rows, `field` every drawn row, each { name, median, max, min, n }. A figure is read by the
 * word since the figure before it, else by the word that read that one ("median 35.0 against 36.4"). The median
 * governs a measure whose own name says maximum ("median daily maximum").
 */
export function statRefusal(note, rows, field = rows) {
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
