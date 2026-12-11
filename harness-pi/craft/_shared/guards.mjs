// The refusals every zone kit shares, each one learned from a 12B run. A kit's render-beat.mjs calls
// them before it draws; the harness copies this folder into the beat beside the kit. A refusal names
// what to change in beat.mjs — the model's only file.
import { BOUND_ABOVE, BOUND_BELOW } from "./bounds.mjs";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { localitiesIn } from "./locality-names.mjs";
import { codeFor, norm, placeNameIn, placeNamesOf } from "./country-names.mjs";
import { energyNameIn } from "./energy-names.mjs";
import { unitOnce } from "./unit-twice.mjs";
import { mainParts } from "./geo-frame.mjs";
import { NUMBER_WORDS, countWordsIn } from "./number-words.mjs";
import { namePlacesFromCodes } from "./place-names.mjs";
import { flowsAgainstTable } from "./flow-table.mjs";
import { readFigures } from "./figures.mjs";
import { groupAggregates } from "./group-aggregates.mjs";
import { iso3ColumnOf, regionScopeIn } from "./regions.mjs";
import { LANGUAGES, READER_STRINGS } from "./reader-strings.mjs";
import { localeOf } from "./locale.mjs";

const front = (here) => {
  const storyboard = join(here, "..", "..", "STORYBOARD.md");
  if (!existsSync(storyboard)) return null;
  const text = readFileSync(storyboard, "utf8").split("---")[1] ?? "";
  return (key) => text.match(new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1]?.replace(/\\"/g, '"');
};

/** The journalist's limits from STORYBOARD.md, or undefined when there are none. */
export function storyLimits(here) {
  const named = front(here)?.("limits");
  return named && !/^none$/i.test(named) ? named.trim() : undefined;
}

/**
 * The limits forms a static plate may print: those that hold the journalist's words, when any does. A static ladder
 * spends its standfirst forms before its rows, and sealed2-wp-rwanda-top seeded (Qwen3.5-9B, 2026-11-26) printed the
 * beat's "Share of women in parliament, per cent." over nine bars, the journalist's caveats gone; rows go first now.
 * @param {unknown[]} forms
 * @param {string | undefined} named
 */
export function heldForms(forms, named) {
  if (!named) return forms;
  const plain = (t) => t.replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/\s+/g, " ");
  const held = forms.filter((form) => typeof form === "string" && plain(form).includes(plain(named)));
  return held.length ? held : forms;
}

/**
 * What the journalist recorded, held on the plate: the credit line with its as-of date (a 12B beat
 * printed "unattributed" with no date), the takeaway as the headline's first form, word for word (one
 * translated it into German, another computed its percentage from the July table), and the named limits
 * carried by the standfirst (one replaced them with its own sentences). A map kit names its basemap's
 * attribution, which the journalist's credit replaced on a choropleth's plate.
 */
/** The credit's as-of date in the story's language: "as of 2025-06-26" closed a French plate (gx-bullet web, 2026-11-13). */
const asOfIn = (language, date) => {
  const [y, m, d] = String(date).split("-");
  const dmy = y && m && d ? `${d}/${m}/${y}` : date;
  // A year alone (the journalist credited "(2025)") is "données de 2025", not "données au 2025".
  const yearOnly = /^\d{4}$/.test(String(date));
  const said = yearOnly
    ? { fr: `données de ${date}`, de: `Stand: ${date}`, es: `datos de ${date}`, pt: `dados de ${date}`, it: `dati del ${date}`, pl: `stan na ${date}`, el: `στοιχεία του ${date}` }
    : { fr: `données au ${dmy}`, de: `Stand: ${d && m ? `${d}.${m}.${y}` : date}`, es: `datos a ${dmy}`, pt: `dados de ${dmy}`, it: `dati al ${dmy}`, pl: `stan na ${d && m ? `${d}.${m}.${y}` : date}`, el: `στοιχεία ${dmy}` };
  return said[language.toLowerCase().slice(0, 2)] ?? `as of ${date}`;
};

/** Whether the credit already writes this full date, in words or figures, in any of the stories' languages. */
const carriesDate = (credit, date) => {
  // A year alone is carried by any credit that writes that year ("(2026)", "pobrane 2 grudnia 2026"): sealed6-pl-mix-change
  // printed "· as of 2026" after both (12B, 2026-12-03).
  if (/^\d{4}$/.test(String(date))) return new RegExp(`(?<!\\d)${date}(?!\\d)`).test(String(credit));
  const [y, m, d] = String(date).split("-").map(Number);
  if (!y || !m || !d) return false;
  const text = String(credit).toLowerCase();
  if (!new RegExp(`(?<!\\d)${y}(?!\\d)`).test(text) || !new RegExp(`(?<!\\d)0?${d}(?!\\d)`).test(text)) return false;
  // A month alone is said in the nominative ("marzec", "Μάρτιος"); inside a date, Polish and Greek decline it
  // ("5 marca", "5 Μαρτίου") — both forms count.
  const at = new Date(Date.UTC(y, m - 1, 15));
  const months = LANGUAGES.flatMap((l) =>
    ["long", "short"].flatMap((month) => [
      at.toLocaleString(l, { month, timeZone: "UTC" }),
      new Intl.DateTimeFormat(l, { day: "numeric", month, timeZone: "UTC" }).formatToParts(at).find((p) => p.type === "month")?.value ?? "",
    ]).map((n) => n.toLowerCase().replace(/\.$/, "")),
  );
  return months.some((n) => n.length > 2 && text.includes(n)) || new RegExp(`(?<!\\d)0?${d}[./-]0?${m}[./-]${y}|${y}-0?${m}-0?${d}`).test(text);
};

/** The credit with its as-of date in the story's language, unless the credit already carries one. */
export const datedCredit = (credit, date, language = "") =>
  credit && date && !carriesDate(credit, date) && !/\bas of\b|\bdonnées au\b|\bdonnées de \d{4}\b|\bStand\b|\bdatos a\b|\bdatos de \d{4}\b|\bdados de\b|\bdati al\b|\bdati del \d{4}\b|\bstan na\b|στοιχεία/iu.test(credit)
    ? `${credit} · ${asOfIn(String(language ?? ""), date)}`
    : credit || (date ? asOfIn(String(language ?? ""), date) : "");

/** What a beat function was called with, by its keys: the only things it can read. */
const shapeOf = (args) =>
  args.length === 0 ? "nothing" : args.map((a) => (a && typeof a === "object" && !Array.isArray(a) ? `{ ${Object.keys(a).join(", ")} }` : Array.isArray(a) ? "an array" : typeof a)).join(", ");

/**
 * A beat function that reads what the kit never passes threw a bare engine message: gx-bullet web (Qwen3.5-9B,
 * 2026-11-13) read r.parts in detail(r), and three renders refused "undefined is not an object (evaluating
 * 'r.parts.map')" until the session stopped. The fault now names the field, its line in beat.mjs and the keys it
 * receives. A function's own Error (a check's refusal) passes word for word.
 */
export function explainFaults(beat) {
  for (const [key, fn] of Object.entries(beat)) {
    if (typeof fn !== "function") continue;
    const explain = (error, args) => {
      if (!(error instanceof TypeError || error instanceof ReferenceError)) return error;
      const line = /\/beat\.mjs:(\d+)/.exec(String(error.stack))?.[1];
      // A helper of the example called by its bare name, which is also a key the function receives (rank(p.rank)):
      // listing that key among what it receives read as "you already have it" (Qwen3.5-9B, twice in a row).
      const bare = error instanceof ReferenceError && /^(\w+) is not defined$/.exec(String(error.message))?.[1];
      if (bare && args.some((a) => a && typeof a === "object" && Object.hasOwn(a, bare))) {
        const param = /^\s*(?:async\s*)?(?:function\s*\w*\s*)?\(?\s*(\w+)/.exec(String(fn))?.[1] ?? "p";
        return new Error(
          `beat.mjs's ${key}(…) failed${line ? ` at line ${line}` : ""}: ${bare}(…) is called as a function, but nothing in beat.mjs defines it — ${param}.${bare} is the number ${key} receives, not a function. A value that works: define it at the top of beat.mjs, e.g. ${bare === "rank" ? 'const rank = (n) => (n === 1 ? "1re" : `${n}e`);' : `const ${bare} = (v) => String(v);`} (the example defines its helpers there), or print ${param}.${bare} directly.`,
        );
      }
      // An index past the end of an array the function receives (c.leaders[2] where the data crowns two): listing the
      // keys reads as "it is there"; the count and the entries say it is not (gx-flow-map web, Gemma 12B, mvg119).
      const past = /evaluating '(\w+)\.(\w+)\[(\d+)\]/.exec(String(error.message));
      const held = past && args.find((a) => a && typeof a === "object" && Array.isArray(a[past[2]]))?.[past[2]];
      const count = held && Number(past[3]) >= held.length
        ? ` ${past[1]}.${past[2]} holds ${held.length} entries on this data, ${JSON.stringify(held).slice(0, 240)}: [${past[3]}] does not exist — a value that works: ${held.length ? `${past[1]}.${past[2]}[${held.length - 1}]` : `no ${past[2]} sentence`}, or drop the words that need it.`
        : "";
      return new Error(`beat.mjs's ${key}(…) failed${line ? ` at line ${line}` : ""}: ${error.message}.${count} ${key} receives ${shapeOf(args)} and nothing else: read anything more from beat.mjs's own constants, by those keys.`);
    };
    beat[key] = function (...args) {
      try {
        const out = fn.apply(this, args);
        return out instanceof Promise ? out.catch((error) => { throw explain(error, args); }) : out;
      } catch (error) {
        throw explain(error, args);
      }
    };
  }
}

// What beat.format printed, held for assertPercentScale. gx-small-multiples web, Qwen3.5-9B (2026-11-16): y returned
// low-carbon / total and format printed it with "%" — Sweden 1,0 %, Poland 0,3 % — and every guard passed, since the
// takeaway ("all sixteen rose") holds on fractions too.
let printed = null;

/** Wraps beat.format so that what it prints can be checked once the render is done. */
/** Marks a beat function applyStoryboard already wraps, so a second pass does not wrap it twice. */
const WRAPPED = Symbol("printed words normalised");

export function recordPrinted(beat) {
  printed = [];
  if (typeof beat?.format !== "function") return;
  const format = beat.format;
  const log = printed;
  beat.format = function (v, ...rest) {
    const out = format.call(this, v, ...rest);
    if (typeof v === "number" && Number.isFinite(v) && typeof out === "string") log.push([v, out]);
    return out;
  };
}

/** A fraction of one printed as a percentage: at least three values, all within ±1 and one of them at least 0.5. */
export function assertPercentScale() {
  // The number the text shows, compared with the value: `${Math.round(v * 100)} %` over fractions is right.
  const number = (out) => Number((/-?\d+(?:[.,]\d+)?/.exec(out.replace(/[\s\u00a0\u202f]/g, "")) ?? [NaN])[0].replace(",", "."));
  const shown = (printed ?? []).filter(([v, out]) => /\d[\s\u00a0\u202f]*%\s*$/.test(out) && Math.abs(number(out) - v) < 0.5);
  const values = [...new Set(shown.map(([v]) => v))];
  if (values.length < 3 || values.some((v) => Math.abs(v) > 1) || Math.max(...values.map(Math.abs)) < 0.5) return;
  const [v, out] = shown.find(([x]) => Math.abs(x) >= 0.5);
  throw new Error(
    `format prints ${v} as "${out}": every value it printed is between 0 and 1, so they are fractions, not percentages — a value that works: multiply the measure by 100 where it is computed (y: (r) => 100 * part / total), and keep format as it is`,
  );
}

/** @param {any} beat @param {string} here @param {{ title?: string, standfirst?: string, source?: string, basemap?: string }} [options] */
// A printed NaN or undefined is a number or a word built from nothing. gx-locator scrolly, 12B (2026-11-16): a title form
// read biggest.mw on objects that carry value; the claim guard said the form dropped the takeaway, never the NaN.
// sealed6-gr-debt-change (gemma-4-12b, 2026-12-09): `findIndex((c) => c.name === c)` — the arrow's parameter shadows the
// name it meant to compare, nothing matches, and every sum built on it printed NaN three renders running.
function selfComparisonIn(here) {
  let source;
  try {
    source = readFileSync(join(here, "beat.mjs"), "utf8");
  } catch {
    return "";
  }
  for (const [k, text] of source.split("\n").entries()) {
    const m = /\(?\s*([A-Za-z_$][\w$]*)\s*\)?\s*=>\s*\1\.[\w$]+\s*[!=]==?\s*\1(?![\w$.])/.exec(text);
    if (m) return ` — beat.mjs line ${k + 1}: \`${m[0]}\` compares ${m[1]} with itself (the arrow's ${m[1]} hides the outer one), so nothing matches; name the outer value differently, or look the column up with col(name)`;
  }
  return "";
}

/** An alt text whose sentence prints undefined or NaN says the takeaway there: the journalist's own sentence, and true. */
const ALPHABETS = { el: /\p{Script=Greek}/u, ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, bg: /\p{Script=Cyrillic}/u };

/**
 * The alt text a page can publish. HANDOVER.md gave a Greek and a Polish page an English one (sealed6-gr-debt-change,
 * 12B; sealed6-pl-exports-partners, Qwen3.5-9B), and "420.05199999999996 TWh" for a sum (sealed6-ca-electricity-mix, 12B).
 */
function soundAlt(written, takeaway, language) {
  if (typeof written !== "string") return written;
  const alt = written.replace(/\d+\.\d*?(?:0{6,}|9{6,})\d*/g, (n) => String(Number(Number(n).toPrecision(12))));
  const lang = String(language ?? "").toLowerCase().slice(0, 2);
  const said = languageOf(alt);
  const foreign = ALPHABETS[lang] ? !ALPHABETS[lang].test(alt) : STOPWORDS[lang] && said && said !== lang;
  if (foreign && takeaway) {
    console.log(`NOTE — alt: it is not written in the page's language (${lang}), so the takeaway is said in its place`);
    return takeaway;
  }
  return soundSentences(alt, takeaway);
}

function soundSentences(alt, takeaway) {
  const nothing = /(?<![\p{L}\p{N}_])(?:NaN|undefined)(?![\p{L}\p{N}_])/u;
  if (!nothing.test(alt) || !takeaway) return alt;
  const sentences = alt.split(/(?<=[.!?…;])\s+/u);
  const at = sentences.findIndex((s) => nothing.test(s));
  console.log(`NOTE — alt: "${sentences[at]}" is built from a key its row does not carry, so the takeaway is said in its place`);
  return sentences.flatMap((s, i) => (i === at ? [takeaway] : nothing.test(s) ? [] : [s])).join(" ");
}

/**
 * "62.0 % — nearly half": the words went with the worked example's share, not this one's (sealed6-syria-refugees-flow,
 * Qwen3.5-9B, 2026-12-11). Words that call a share a half it is not are dropped; the share stays.
 */
function trueHalf(text) {
  return text.replace(
    /(\d+(?:[.,]\d+)?)(\s*(?:%|per cent))(\s*[—–,-]\s*(?:(nearly|almost|just under|more than|over|just over|about|roughly|presque|près de|plus de)\s+)?(?:a |the |la )?(?:half|moitié)(?:\s+of (?:them|all|the total))?)(?=\s*[.;,]|$)/giu,
    (whole, n, unit, words, how) => {
      const share = Number(n.replace(",", "."));
      const under = /nearly|almost|under|presque|près/i.test(how ?? "");
      const over = /more|over|plus/i.test(how ?? "");
      return (under ? share >= 45 && share <= 50 : over ? share > 50 && share < 58 : Math.abs(share - 50) <= 4) ? whole : `${n}${unit}`;
    },
  );
}

/**
 * "1 exceed 3850.5 %" of a map whose highest reading is 3850.5: the place is AT the figure, not above it
 * (sealed6-me-water-stress alt, Qwen3.5-9B, read 2026-12-11). Where the count is of the rows at or above, it says so.
 */
export function trueExceed(text, rows) {
  if (typeof text !== "string" || !Array.isArray(rows)) return text;
  const values = rows.map((r) => r?.value).filter(Number.isFinite);
  if (!values.length) return text;
  const reach = { exceed: "reach", exceeds: "reaches", "are above": "are at or above", "is above": "is at or above", "are over": "are at or above", "is over": "is at or above", "dépassent": "atteignent", "dépasse": "atteint" };
  return text.replace(
    /(?<![\p{L}\d.,])(\d+)((?:\s+[\p{L}-]+){0,3}?)\s+(exceeds?|(?:are|is) (?:above|over)|dépassent|dépasse)\s+(\d[\d,. \u00a0\u202f]*\d|\d)/giu,
    (whole, n, what, verb, figure) => {
      const bare = figure.replace(/[ \u00a0\u202f]/g, "");
      const grouped = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(bare) ? bare.replace(/,/g, "") : bare.replace(",", ".");
      const floor = Number(grouped);
      const above = values.filter((v) => v > floor).length;
      const at = values.filter((v) => v >= floor).length;
      return Number.isFinite(floor) && above !== Number(n) && at === Number(n) ? `${n}${what} ${n === "1" && verb.toLowerCase() === "exceed" ? "reaches" : reach[verb.toLowerCase()]} ${figure}` : whole;
    },
  );
}

function refusePrintedNothing(beat, here) {
  const found = [];
  const look = (where, v) => {
    if (typeof v === "string") {
      const hit = /(?<![\p{L}\p{N}_])(NaN|undefined)(?![\p{L}\p{N}_])/u.exec(v);
      if (hit) found.push(`${where}: "${v}" prints ${hit[1]}`);
    } else if (Array.isArray(v)) v.forEach((x, i) => typeof x === "string" && look(`${where}[${i}]`, x));
  };
  for (const [key, v] of Object.entries(beat)) look(key, v);
  // gx-lollipop web, 12B (2026-11-19): `limits:` written as a YAML list, "- `a` - `b`", which JavaScript reads as a
  // subtraction of two strings; the field arrived as the NUMBER NaN and the page printed it twice.
  for (const [key, v] of Object.entries(beat))
    if (typeof v === "number" && Number.isNaN(v))
      found.push(`${key} is NaN: a list written "- \`a\` - \`b\`" is read as a subtraction; write it as an array, ${key}: [\`first form\`, \`shorter form\`]`);
  if (Array.isArray(beat.gestures))
    beat.gestures.forEach((g, i) => g && typeof g === "object" && ["note", "card", "label"].forEach((k) => look(`gestures[${i}].${k}`, g[k])));
  if (found.length)
    throw new Error(`${found.join("; ")} — it is built from a key its object does not carry, or from an empty cell: read the expression that builds it, and use a key the object has${here ? selfComparisonIn(here) : ""}`);
}

const RATIO_WORD = /^\s*(?:×|x\b|times\b|fois\b|mal\b|veces\b|vezes\b|razy\b)/iu;

/**
 * "A is N times B" in a sentence the beat prints: N must be A / B (or B / A), at the places N is written. Code restates
 * it rather than refusing: the figures are in the sentence, so the ratio is arithmetic, not a judgement. The limits of
 * sealed2-wp-rwanda-top said "Rwanda's 63.8 % is 1.3 times Cuba's 55.7 %" (1.15) and printed (Qwen3.5-9B, 2026-11-26).
 */
export function restateRatios(text) {
  if (typeof text !== "string") return text;
  const sentences = text.split(/(?<=[.!?…;])\s+/u);
  const restated = sentences.map((sentence) => {
      const figures = readFigures(sentence).filter((f) => !f.glued).map((f) => ({ at: f.start, end: f.end, raw: f.digits, n: f.magnitude }));
      const ratios = figures.filter((f) => RATIO_WORD.test(sentence.slice(f.end)));
      const isYear = (f) => Number.isInteger(f.n) && f.n >= 1700 && f.n <= 2100 && !/[.,]/.test(f.raw);
      let out = sentence;
      for (const r of [...ratios].reverse()) {
        const before = figures.filter((f) => f.end <= r.at && !ratios.includes(f) && !isYear(f) && f.n > 0);
        const after = figures.find((f) => f.at > r.end && !ratios.includes(f) && !isYear(f) && f.n > 0);
        if (!before.length || !after) continue;
        const places = (r.raw.split(/[.,]/)[1] ?? "").length;
        const holds = (x) => Math.abs(x - r.n) <= 0.5 * 10 ** -places + 1e-9;
        if (before.some((a) => holds(a.n / after.n) || holds(after.n / a.n))) continue;
        const a = before[0].n;
        // Written below 1 ("0.9 times"), the ratio is the smaller figure over the larger.
        const ratio = (r.n < 1) === (a < after.n) ? a / after.n : after.n / a;
        const written = ratio.toFixed(Math.max(places, 1));
        const restated = r.raw.includes(",") ? written.replace(".", ",") : written;
        out = out.slice(0, r.at) + restated + out.slice(r.end);
        console.log(`ratio restated: "${r.raw}" → "${restated}" (${before[0].raw} / ${after.raw})`);
      }
      return out;
    });
  return restated.every((t, i) => t === sentences[i]) ? text : restated.join(" ");
}

const READING_LABEL = READER_STRINGS.readingLabel;
const READING_LABELLED = new RegExp(`^\\s*(?:${Object.values(READING_LABEL).map((l) => l.replace(/\s*:\s*$/, "")).join("|")})\\s*:\\s*`, "u");

const PLACE_NOUN = "countries|country|nations|places|territories|states|regions|cities|economies|islands|pays|territoires|régions|villes|états|îles|länder|staaten|países|paesi|regioni|città";
const RANK_WORD = "highest|largest|biggest|greatest|top|lowest|smallest|bottom|premiers|premières|derniers|dernières";
const COUNT_WORD = `\\d+|${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join("|")}`;
const COUNT_OF_PLACES = new RegExp(`(?<![\\p{L}\\p{N}.,])(${COUNT_WORD})\\s+(?:[\\p{L}-]+\\s+){0,2}?(?:${PLACE_NOUN}|others|autres)(?![\\p{L}])`, "giu");
const RANKED_COUNT = new RegExp(`(?<![\\p{L}])(?:${RANK_WORD})\\s+(${COUNT_WORD})(?![\\p{L}\\p{N}])`, "giu");
const RANK_CLAIM = /(?<![\p{L}])(?:largest|highest|biggest|greatest|top|lowest|smallest|bottom|leading|most|least|plus|moins|premiers|premières|derniers|dernières|größten|höchsten|niedrigsten|kleinsten|mayores|menores|maggiori|minori|maiores)(?![\p{L}])/iu;

const PART_OF = new RegExp(`(?<![\\p{L}\\p{N}.,])(${COUNT_WORD})\\s+(?:out\\s+of|of|sur|de|von|su)\\s+$`, "iu");

/**
 * The counts of places a sentence states ("13 countries", "the highest 13", "four others"); years are not counts. In
 * "11 of 42 countries reported" the part is the count: the whole may be a region the rows never hold (the stress-t map's
 * forty-two European countries, thirty-one of them no-data).
 */
function placeCounts(sentence) {
  const s = String(sentence);
  const n = (w) => (/^\d+$/.test(w) ? Number(w) : NUMBER_WORDS[w.toLowerCase()]);
  return [...s.matchAll(COUNT_OF_PLACES), ...s.matchAll(RANKED_COUNT)]
    .map((m) => n(s.slice(0, m.index + m[0].indexOf(m[1])).match(PART_OF)?.[1] ?? m[1]))
    .filter((c) => c > 1 && !(c >= 1700 && c <= 2100));
}

/** The kit's class reading in each story language: [the long form, the short form]. */
const CLASS_READING = {
  en: ["Reading: the colour is a class, not a number; its limits are printed in the legend.", "Reading: the colour is a class."],
  fr: ["Lecture : la couleur est une classe, pas un nombre ; ses bornes sont imprimées dans la légende.", "Lecture : la couleur est une classe."],
  es: ["Lectura: el color es una clase, no un número; sus límites figuran en la leyenda.", "Lectura: el color es una clase."],
  pt: ["Leitura: a cor é uma classe, não um número; os limites estão na legenda.", "Leitura: a cor é uma classe."],
  de: ["Lesehilfe: Die Farbe ist eine Klasse, keine Zahl; ihre Grenzen stehen in der Legende.", "Lesehilfe: Die Farbe ist eine Klasse."],
  it: ["Lettura: il colore è una classe, non un numero; i limiti sono nella legenda.", "Lettura: il colore è una classe."],
  nl: ["Lezing: de kleur is een klasse, geen getal; de grenzen staan in de legenda.", "Lezing: de kleur is een klasse."],
};
const CLASS_WORDS = /couleur est une classe|colou?r is a class|color es una clase|cor é uma classe|Farbe ist eine Klasse|colore è una classe|kleur is een klasse/i;

/**
 * The characters two lines of a title hold at each export size (plan U12, R8). A plate's headline is set in the
 * direction's display register: at most 32 px (nocturne; creme 30, rapport 27) on a column of the frame less two pads
 * of at most 56 px. The frame is 960 px wide at landscape and 540 at square and portrait (directedFrame), and a display
 * glyph averages about 0.55 em, so a line holds (960 − 112) / 17.6 = 48 characters at landscape and 24 at the others.
 * An estimate, kept on the safe side: the sealed5 renders (2026-11-29) printed 130-character takeaways on four lines.
 */
export const TITLE_TWO_LINES = { landscape: 96, square: 48, portrait: 48 };

/** The slot this beat renders, from STORYBOARD.md's slots list: its beat directory is named after its id. */
function slotOf(here) {
  const storyboard = join(here, "..", "..", "STORYBOARD.md");
  if (!existsSync(storyboard)) return {};
  const text = readFileSync(storyboard, "utf8").split("---")[1] ?? "";
  const id = basename(here);
  const entry = text.split(/^\s*-\s+id:\s*/m).slice(1).find((e) => e.split("\n")[0].trim().replace(/^"|"$/g, "") === id);
  if (!entry) return {};
  const value = (key) => entry.match(new RegExp(`^\\s*${key}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1];
  return { format: value("format"), size: value("size") };
}

/**
 * A title longer than two lines at its size gives way to the beat's shortest form that does fit; every form left has
 * already kept the takeaway's claim (claimKept). The takeaway is then no longer the headline, so it heads the
 * standfirst, word for word: the beat still prints the journalist's sentence. It runs last, after the standfirst has
 * dropped any sentence that restated the headline, so the takeaway is not there twice. A beat with no form that fits keeps its
 * title, and the note says what a shorter form needs.
 */
function titleInTwoLines(beat, here, takeaway, { title, standfirst }) {
  if (!takeaway || !(title in beat)) return;
  const most = TITLE_TWO_LINES[slotOf(here).size] ?? TITLE_TWO_LINES.landscape;
  const flat = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
  const length = (t) => [...flat(t)].length;
  const forms = [beat[title]].flat();
  if (typeof forms[0] !== "string" || length(forms[0]) <= most) return;
  const fit = forms.filter((f) => typeof f === "string" && length(f) <= most);
  if (!fit.length) {
    console.log(`NOTE — title: "${flat(forms[0])}" runs past two lines at this size (${most} characters). A shorter form after it, in ${most} characters or fewer, says the takeaway with every number; the plate then prints the takeaway in full at the head of the standfirst.`);
    return;
  }
  beat[title] = Array.isArray(beat[title]) ? fit : fit[0];
  const said = flat(takeaway);
  if (fit.some((f) => flat(f) === said)) return;
  const sentence = /[.!?…。]$/.test(said) ? said : `${said}.`;
  const headed = (f) => (typeof f !== "string" ? f : flat(f) ? `${sentence} ${f.trim()}` : sentence);
  const first = beat[standfirst];
  if (typeof first === "function") beat[standfirst] = (...a) => headed(first(...a));
  // Where the takeaway leaves the column no room, the next form is the first one without it: it keeps the journalist's
  // limits, and the short title keeps every figure. With the takeaway in every form, a static bubble map with a four-line
  // credit was refused, 36 px short (bubble-static-long-credit, red since 2026-12-01, skipped without a MapTiler key).
  else if (Array.isArray(first)) beat[standfirst] = first.flatMap((f, i) => (i === 0 && typeof f === "string" && flat(f) ? [headed(f), f] : [headed(f)]));
  else beat[standfirst] = headed(first ?? "");
  console.log(`NOTE — title: "${flat(forms[0])}" runs past two lines at this size (${most} characters): the plate prints "${flat(fit[0])}" as the title and the takeaway at the head of the standfirst — the harness applied it`);
}

const bareWord = (w) => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** A word's head, and every head of a known word: "Ελλάδας" is heard in "Ελλάδα", "Σεπτέμβριο" in "Σεπτεμβρίου". */
const headOf = (w) => bareWord(w).slice(0, Math.max(4, Math.ceil([...w].length * 0.6)));
const addHeads = (set, text) => {
  for (const w of text.match(/\p{L}{3,}/gu) ?? []) {
    const bare = bareWord(w);
    for (let n = Math.min(4, bare.length); n <= bare.length; n++) set.add(bare.slice(0, n));
  }
  return set;
};

/** Every word of the story's sources: the article, the storyboard, the data, and what the beat prints elsewhere. */
function storyWords(here, printed) {
  const root = join(here, "..", "..");
  const files = [join(root, "source", "article.md"), join(root, "STORYBOARD.md"), join(here, "data.json"), join(here, "BRIEF.md")];
  return addHeads(new Set(), [...files.filter((f) => existsSync(f)).map((f) => readFileSync(f, "utf8")), ...printed.filter((t) => typeof t === "string")].join(" "));
}

/** The words any story may capitalise: every country and month, in its language and in English. */
const commonNames = new Map();
function namesAnywhere(language) {
  const lang = language || "en";
  if (commonNames.has(lang)) return commonNames.get(lang);
  const heads = new Set();
  const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  for (const l of new Set([lang, "en"])) {
    const regions = new Intl.DisplayNames([l], { type: "region", fallback: "none" });
    for (const a of letters) for (const b of letters) addHeads(heads, regions.of(a + b) ?? "");
    for (let m = 0; m < 12; m++) for (const month of ["long", "short"]) addHeads(heads, new Date(Date.UTC(2024, m, 15)).toLocaleDateString(l, { month, day: "numeric", timeZone: "UTC" }));
  }
  commonNames.set(lang, heads);
  return heads;
}
/** "Polish" keeps three letters of "Poland": an inhabitant or a language, by its ending. */
const DEMONYM = /(?:ish|ian|ean|ese|ais|aise|ois|oise|ien|ienne|ano|ana|[aeiu]n)s?$/iu;

/** The capitalised words inside a sentence that no source holds: not a country, its people, an acronym or a month. */
function unheardNames(sentence, known, language) {
  const common = namesAnywhere(language);
  const countries3 = (w) => DEMONYM.test(w) && [...common].some((h) => h.length >= 4 && h.startsWith(bareWord(w).slice(0, 3)));
  return [...sentence.matchAll(/(?<=[\p{L}\p{N},;)’'»”]\s?)(?<![\p{L}])\p{Lu}\p{Ll}{3,}/gu)]
    .map((m) => m[0])
    .filter((w) => !known.has(headOf(w)) && !common.has(headOf(w)) && !countries3(w) && !placeNamesOf(w).length);
}

export function applyStoryboard(beat, here, { title = "title", standfirst = "limits", source = "source", basemap } = {}) {
  // A 12B beat once exported its fields one by one; the first write below then threw a bare TypeError.
  if (!beat || typeof beat !== "object")
    throw new Error("beat.mjs has no default export: put every field in one object, export default { title: …, limits: …, source: …, check(…) { … } } (see CONTRACT.md)");
  explainFaults(beat);
  namePlacesFromCodes(beat, here);
  flowsAgainstTable(beat, here);
  for (const key of [title, standfirst])
    if (!(key in beat)) continue;
    else if (Array.isArray(beat[key])) beat[key] = beat[key].map(restateRatios);
    else beat[key] = restateRatios(beat[key]);
  for (const key of [standfirst, "reading"]) if (key in beat) beat[key] = keyNotPlaced(beat[key]);
  refusePrintedNothing(beat, here);
  recordPrinted(beat);
  const field = front(here);
  if (!field) return;
  storySpelling(beat, field);
  const credit = field("credit");
  const asOf = field("effectiveDate");
  const dated = credit && asOf ? datedCredit(credit, asOf, field("language")) : credit;
  // A beat that gives its source as forms (a video's one-line credit) keeps forms: the dated credit, then the credit
  // alone. One dated string ran past the line and every render refused (gx-bullet video, Qwen3.5-9B, 2026-11-13).
  // The beat's own forms shorter than the credit stay too, dated first: the credit with its date overran a video's line,
  // its shorter forms were dropped, and the plate printed it undated (gx-bullet video, Qwen3.5-9B, 2026-11-13).
  // A credit that already carries its date (sealed6-ca-interprovincial-flow: "… (2026).") keeps the shorter forms too.
  if (credit && Array.isArray(beat[source])) {
    const shorter = beat[source].map((f) => String(f ?? "").trim()).filter((f) => f && f.length < credit.length);
    const lang = field("language");
    const datedShorter = dated !== credit ? shorter.map((f) => datedCredit(f, asOf, lang)) : [];
    beat[source] = [...new Set([dated, ...datedShorter, credit, ...shorter])];
  } else if (credit) beat[source] = dated;
  const withBasemap = (form) => (String(form ?? "").includes(basemap) ? form : [form, basemap].filter(Boolean).join(" · "));
  if (basemap) beat[source] = Array.isArray(beat[source]) ? beat[source].map(withBasemap) : withBasemap(beat[source]);
  const named = field("limits");
  const first = [beat[standfirst]].flat()[0];
  // A standfirst written as a function of the render's reading is checked by the kit once it has called it.
  if (named && !/^none$/i.test(named) && first !== undefined && typeof first !== "function") {
    const words = (t) => String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3);
    const said = new Set(words(first));
    const theirs = words(named);
    if (theirs.length && theirs.filter((w) => said.has(w)).length / theirs.length < 0.4) {
      // The journalist's words are known, so code puts them first instead of refusing: the refusal cost a turn on 71 of
      // the worked examples' own first forms, and Qwen3.5-9B answered it by moving the words to a form desktop never shows.
      // A sentence of the beat's that says the journalist's in other words goes: printed after them it read as the
      // same sentence twice (gx-flow-map web, Qwen3.5-9B, 2026-11-19: « …sa largeur est le nombre de personnes. Une
      // bande par pays d'accueil, sa LARGEUR proportionnelle à la mesure choisie. »).
      const theirSet = new Set(theirs);
      const restates = (sentence) => {
        const ws = words(sentence);
        const shared = ws.filter((w) => theirSet.has(w)).length;
        return shared >= 3 && shared / ws.length >= 0.4;
      };
      const kept = String(first).trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u).filter((sentence) => !restates(sentence));
      const theirWords = named.trim();
      const closed = kept.length && !/[.!?…]["»”’)]*$/u.test(theirWords) ? `${theirWords}.` : theirWords;
      const opened = [closed, ...kept].join(" ");
      // The journalist's words alone come before the beat's shorter forms, which leave them out: two maps printed "Water
      // stress in 2022." and no limit (sealed6-me-water-stress, both students, 2026-12-11).
      beat[standfirst] = Array.isArray(beat[standfirst]) ? [...new Set([opened, closed, ...beat[standfirst].slice(1)])] : opened;
      console.log(`${standfirst}: opened with the journalist's words — ${opened}`);
    } else {
      // The beat copied one of the journalist's sentences and left another out: "Lower or single chamber only." went
      // from a plate that kept the UAE sentence (sealed2-wp-half-seats seeded, Qwen3.5-9B, 2026-11-26).
      const unsaid = named.trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u).filter((sentence) => {
        const ws = words(sentence);
        return ws.length && ws.filter((w) => said.has(w)).length / ws.length < 0.5;
      });
      if (unsaid.length) {
        const opened = [...unsaid, String(first).trim()].join(" ");
        beat[standfirst] = Array.isArray(beat[standfirst]) ? [opened, ...beat[standfirst].slice(1)] : opened;
        console.log(`${standfirst}: opened with the journalist's words it left out — ${unsaid.join(" ")}`);
      }
    }
  }
  // A sentence that restates one of the journalist's limits keeps their figures: the beat copied "Rwanda reserves 24 of
  // its 80 seats" into its first form as "24 of its 8 seats", which the word check above reads as the same sentence
  // (sealed2-wp-rwanda-top, 12B, 2026-11-25).
  if (named && !/^none$/i.test(named)) {
    const words = (t) => String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/\d/.test(w));
    const figures = (t) => (String(t).match(/\d+(?:[.,\u00a0\u202f ]\d+)*/g) ?? []).join(" ");
    const sentences = (t) => String(t).trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u);
    const theirs = sentences(named).filter((t) => figures(t));
    const restored = (form) => {
      if (typeof form !== "string") return form;
      return sentences(form)
        .map((sentence) => {
          const ws = new Set(words(sentence));
          const twin = theirs.find((t) => {
            const tw = words(t);
            return tw.length >= 3 && tw.filter((w) => ws.has(w)).length / tw.length >= 0.75 && ws.size <= tw.length + 2;
          });
          if (!twin || figures(twin) === figures(sentence)) return sentence;
          console.log(`${standfirst}: "${sentence}" gives other figures than the journalist's limits — printed as "${twin}"`);
          return twin;
        })
        .join(" ");
    };
    if (Array.isArray(beat[standfirst])) beat[standfirst] = beat[standfirst].map(restored);
    else if (typeof beat[standfirst] === "string") beat[standfirst] = restored(beat[standfirst]);
  }
  // The standfirst's first form is held in the journalist's words, so the language check below never reads it: an
  // English scrolly closed on "…the council is advisory. Lecture : estimation de VDEM pour 2025. Les chiffres sont…"
  // (sealed2-wp-half-seats, Qwen3.5-9B, 2026-11-26). The beat's own sentences in another language go.
  const told = String(field("language") ?? "").toLowerCase().slice(0, 2);
  // A reading line keeps the worked example's label over a translated sentence: an English map printed "Lecture: the
  // color represents a class…" (sealed3-ob-europe-map, 12B, 2026-11-27). The label is the story's language's.
  const label = READING_LABEL[told];
  if (label) {
    const relabel = (t) => (typeof t === "string" ? t.replace(READING_LABELLED, label) : t);
    if (Array.isArray(beat.reading)) beat.reading = beat.reading.map(relabel);
    else beat.reading = relabel(beat.reading);
  }
  // A chart in another language names its countries in that language: a French chart printed "Marshall Islands" and
  // "North Macedonia", data.json's English names (sealed3-ob-france-etats-unis, Qwen3.5-9B, 2026-11-27). The gestures
  // follow the rows they name.
  // Small multiples hold theirs in panels, a bridge in steps.
  const rowsField = ["rows", "panels", "steps"].find((k) => Array.isArray(beat[k]));
  if (told && told !== "en" && rowsField) {
    const inLanguage = (name) => {
      const [, place, rest] = name.match(/^(.*?)(\s*\([^()]*\))?$/u) ?? [];
      const said = place && (placeNameIn(place, told) ?? energyNameIn(place, told));
      return said ? `${said}${rest ?? ""}` : undefined;
    };
    // A row that prints its own label keeps its name: the beat may key its own lookups on it ("no French article
    // recorded for Allemagne" once the name was rewritten under a beat that printed label "Allemagne", gx-bullet-scrolly
    // seeded, 12B, 2026-11-28). Only the label it prints follows the language.
    beat[rowsField] = beat[rowsField].map((r) => {
      if (!r || typeof r.label !== "string") return r;
      const said = inLanguage(r.label);
      return said ? { ...r, label: said } : r;
    });
    const renamed = new Map();
    for (const r of beat[rowsField]) {
      if (!r || typeof r.name !== "string" || typeof r.label === "string" || renamed.has(r.name)) continue;
      const said = inLanguage(r.name);
      if (said) renamed.set(r.name, said);
    }
    // Towns follow too, all of them or none: a Greek page printed "Kalamata" under its Greek title (locality-names.mjs).
    const bare = [...new Set(beat[rowsField].filter((r) => r && typeof r.name === "string" && typeof r.label !== "string").map((r) => r.name))];
    if (!renamed.size) {
      const article = join(here, "..", "..", "source", "article.md");
      const words = [field("takeaway"), field("subject"), field("comparison"), existsSync(article) ? readFileSync(article, "utf8") : ""].filter(Boolean).join(" ");
      for (const [from, to] of localitiesIn(bare, told, words) ?? []) renamed.set(from, to);
    }
    if (renamed.size) {
      // A field that names a row (a mark, a subject, a comparison list) follows it; the words a gesture prints say the
      // new name where they said the old one.
      const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const inWords = (text) =>
        [...renamed].reduce((s, [from, to]) => s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(from)}(?![\\p{L}\\p{N}])`, "gu"), to), text);
      const follow = (v, k) =>
        typeof v === "string"
          ? ["note", "card", "label"].includes(k) ? inWords(v) : renamed.get(v) ?? v
          : Array.isArray(v)
            ? v.map((x) => follow(x, k))
            : v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype
              ? Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, follow(x, kk)]))
              : v;
      beat[rowsField] = beat[rowsField].map((r) => (r && renamed.has(r.name) ? { ...r, name: renamed.get(r.name) } : r));
      for (const key of Object.keys(beat)) if (key !== rowsField && !beat[key]?.[WRAPPED]) beat[key] = follow(beat[key], key);
      console.log(`NOTE — ${rowsField}: named in the story's language (${told}): ${[...renamed].map(([a, b]) => `${a} → ${b}`).join(", ")}`);
    }
  }
  rowsAtTitleScale(beat, [beat[title]].flat()[0]);
  const lead = [beat[standfirst]].flat()[0];
  if (told && typeof lead === "string") {
    // A label set French-style, a space before its colon ("Lecture : Estimates from V-Dem…"), is the worked example's,
    // not the sentence's: an English story printed it (sealed2-wp-half-seats seeded, Qwen3.5-9B, 2026-11-26).
    const unlabelled = (t) => (told === "fr" ? t : t.replace(/^\p{Lu}\p{Ll}+ : (?=\p{Lu})/u, ""));
    const raw = lead.trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u);
    const sentences = raw.map(unlabelled);
    const relabelled = sentences.some((t, j) => t !== raw[j]);
    const theirs = named && !/^none$/i.test(named) ? named.trim() : "";
    // A sentence too short for languageOf ("Lecture : estimation de VDEM pour 2025.") is read by the function words no
    // English plate prints, as the note check below does.
    const foreign = (sentence) => {
      const said = languageOf(sentence);
      if (said) return said !== told;
      if (told !== "en") return false;
      const ws = sentence.replace(/\p{Lu}\p{L}*\s+(?:\p{Ll}{1,3}\s+)+(?=\p{Lu})/gu, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
      return ws.some((w) => NOT_ENGLISH.has(w));
    };
    const kept = sentences.filter((sentence) => theirs.includes(sentence.trim()) || !foreign(sentence));
    if (kept.length < sentences.length || relabelled) {
      const left = kept.join(" ") || theirs;
      if (left) {
        console.log(`${standfirst}: dropped the sentences not in the story's language (${told}) — ${left}`);
        beat[standfirst] = Array.isArray(beat[standfirst]) ? [left, ...beat[standfirst].slice(1)] : left;
      }
    }
  }
  const takeaway = field("takeaway");
  const norm = (t) => String(t).replace(/\s+/g, " ").trim().replace(/[.。]$/, "");
  // Apostrophes and quotation marks are typography, not words: Qwen3.5-9B typed "d'un" for "d’un" and three renders
  // refused a difference it cannot see (gx-proportional-symbol web, 2026-11-13). Equal but for them, the plate prints
  // the journalist's own. Ligatures are typography too: its tokenizer writes "af\uFB01lée" for "affilée" (gx-calendar-heatmap
  // scrolly, mvq53), so compatibility forms fold before comparing.
  const plain = (t) => norm(t).normalize("NFKC").replace(/[’‘ʼ`´]/g, "'").replace(/[«»“”„]/g, '"').replace(/\s+/g, "");
  const headline = [beat[title]].flat()[0];
  // A slip of a letter or two with every figure intact is the takeaway mistyped: Qwen3.5-9B cannot write "affilée"
  // ("afﬁlée", then "afilée"; gx-calendar-heatmap scrolly, mvq53-54). Figures are what a title must never change.
  const digits = (t) => (plain(t).match(/\d+/g) ?? []).join(",");
  const slip = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return false;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[b.length] <= 2;
  };
  // The takeaway with a clause run on after it is the article's sentence where the storyboard kept one clause
  // (gx-cartogram video, Qwen3.5-9B, mvq75): the plate prints the journalist's takeaway and drops the added clause.
  const runOn = (h, t) => h.startsWith(t) && /^(\s*[;:—–]|,\s)/.test(h.slice(t.length));
  if (takeaway && headline !== undefined && norm(headline) !== norm(takeaway) && (plain(headline) === plain(takeaway) || runOn(norm(headline), norm(takeaway)) || (digits(headline) === digits(takeaway) && slip(plain(headline), plain(takeaway)))))
    beat[title] = Array.isArray(beat[title]) ? [takeaway, ...beat[title].slice(1)] : takeaway;
  // A title may drop whole clauses of the takeaway that state a figure: the headline guard offers that form when the
  // figure is not one the plate draws, and demanding the clause back here left no title that passes both (gx-cartogram
  // web, 12B, 2026-11-14). Kept clauses stay the journalist's words, in order.
  // Any other first form is not the journalist's sentence, and the one that works is known: the takeaway itself. The
  // professor copied it for the student in the 2026-11-21 repair replay (diverging-bar, a title computed from the rows);
  // the plate prints it and says so (Tom: code before model).
  else if (takeaway && headline !== undefined && norm(headline) !== norm(takeaway) && !droppedFigureClauses(norm(takeaway), norm(headline))) {
    console.log(`NOTE — title: its first form "${norm(headline)}" is not the journalist's takeaway; the plate prints the takeaway, word for word`);
    beat[title] = Array.isArray(beat[title]) ? [takeaway, ...beat[title].slice(1)] : takeaway;
  }
  // A standfirst sentence whose figures and words are all the title's says the headline again one line down: "Rwanda's
  // share is 63.8 %" under "Rwanda had the highest share … 63.8 per cent" (sealed2-wp-rwanda-top seeded, 12B on Osaurus,
  // 2026-11-26). It goes; the journalist's own limits stay, and a form never goes empty.
  {
    const heading = [beat[title]].flat().filter((t) => typeof t === "string").join(" ");
    const theirs = named && !/^none$/i.test(named) ? named : "";
    const words = (t) => String(t).toLowerCase().replace(/['’]s\b/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/\d/.test(w));
    const figures = (t) => String(t).match(/\d+(?:[.,]\d+)?/g) ?? [];
    const headWords = new Set(words(heading));
    const headFigures = new Set(figures(heading));
    const echoes = (sentence) => {
      const fs = figures(sentence);
      // A year alone dates the measure ("Share of women in parliament in 2025."): a reading must be among the figures.
      // One word of its own is a rewording, not news: "remains at 4.06" under "was still 4.06" (sealed2-fr-world-halved).
      const ws = words(sentence);
      const own = ws.filter((w) => !headWords.has(w)).length;
      return fs.some((f) => !/^(?:19|20)\d{2}$/.test(f)) && fs.every((f) => headFigures.has(f)) && own <= (ws.length >= 5 ? 1 : 0) && !theirs.includes(sentence.trim());
    };
    const trimmed = (form) => {
      if (typeof form !== "string") return form;
      const sentences = form.trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u);
      const kept = sentences.filter((t) => !echoes(t));
      if (!kept.length || kept.length === sentences.length) return form;
      console.log(`NOTE — ${standfirst}: "${sentences.filter(echoes).join(" ")}" only restates the title's figure, so it is not printed`);
      return kept.join(" ");
    };
    if (heading && beat[standfirst] !== undefined) beat[standfirst] = Array.isArray(beat[standfirst]) ? beat[standfirst].map(trimmed) : trimmed(beat[standfirst]);
  }
  // A standfirst sentence of the beat's that counts places can only count what the rows hold: "Data reflects the highest
  // 13 countries" over 12 bars of 190 (sealed3-ob-pacific-top, 12B, 2026-11-27), "across 8955 European countries" from
  // one row per country and year (sealed3-ob-europe-map, 12B). A count the rows, data.json or the story hold stays; any
  // other is not printed, since the kit's own scope line says how many are drawn. The journalist's sentences stay.
  if (Array.isArray(beat.rows) && beat[standfirst] !== undefined) {
    const theirs = named && !/^none$/i.test(named) ? named : "";
    const placeOf = (r) => (r && typeof r === "object" ? r.key ?? r.name : undefined);
    const held = new Set([new Set(beat.rows.map(placeOf).filter((p) => p != null)).size]);
    const dataFile = join(here, "data.json");
    if (existsSync(dataFile)) {
      const data = JSON.parse(readFileSync(dataFile, "utf8"));
      const at = (data.columns ?? []).findIndex((c) => c.name === "entity" || c.type === "text");
      if (at >= 0) held.add(new Set((data.rows ?? []).map((r) => r[at])).size);
    }
    const story = [field("takeaway"), theirs, field("subject"), field("comparison"), ...[beat[title]].flat()].filter((s) => typeof s === "string").join(" ");
    for (const m of story.matchAll(/\d+/g)) held.add(Number(m[0]));
    for (const n of countWordsIn(story)) held.add(n);
    const wrong = (sentence) => !theirs.includes(sentence.trim()) && placeCounts(sentence).some((n) => !held.has(n));
    const pruned = (form) => {
      if (typeof form !== "string") return form;
      const sentences = form.trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u);
      const kept = sentences.filter((s) => !wrong(s));
      if (kept.length === sentences.length) return form;
      console.log(`NOTE — ${standfirst}: "${sentences.filter(wrong).join(" ")}" counts places the rows do not hold, so it is not printed`);
      return kept.join(" ");
    };
    const forms = [beat[standfirst]].flat();
    const left = forms.map(pruned).filter((f) => f !== "");
    // A form left with no sentence goes; with none left, the journalist's limits, else the beat's words as written.
    const out = left.length ? left : theirs ? [theirs] : forms;
    beat[standfirst] = Array.isArray(beat[standfirst]) ? out : out[0];
  }
  // A standfirst sentence of the beat's that names what no source of the story names is not printed: "η Κάλυμνος έχει
  // λιγότερες" under six stations, none of them Kalymnos (sealed6-gr-summer-maxima, Qwen3.5-9B, 2026-12-11).
  if (beat[standfirst] !== undefined && !/^de\b/i.test(told ?? "")) {
    const known = storyWords(here, [title, "eyebrow", "unit", source].flatMap((k) => [beat[k]].flat()).concat((beat.rows ?? []).map((r) => r?.name)));
    const theirs = named && !/^none$/i.test(named) ? named : "";
    const stranger = (sentence) => !theirs.includes(sentence.trim()) && unheardNames(sentence, known, told).length > 0;
    const heard = (form) => {
      if (typeof form !== "string") return form;
      const sentences = form.trim().split(/(?<=[.!?…])\s+(?=\p{Lu})/u);
      const kept = sentences.filter((s) => !stranger(s));
      if (kept.length === sentences.length) return form;
      const names = sentences.flatMap((s) => (stranger(s) ? unheardNames(s, known, told) : []));
      console.log(`NOTE — ${standfirst}: "${sentences.filter(stranger).join(" ")}" names ${[...new Set(names)].join(", ")}, which no source of the story names, so it is not printed`);
      return kept.join(" ");
    };
    const forms = [beat[standfirst]].flat();
    const left = [...new Set(forms.map(heard).filter((f) => f !== ""))];
    const out = left.length ? left : theirs ? [theirs] : forms;
    beat[standfirst] = Array.isArray(beat[standfirst]) ? out : out[0];
  }
  // A scope sentence that ranks ("The 12 largest of 237 countries") is true only when the frame draws the top rows, and
  // the frame draws the rows the gestures act on: two windows around Japan and India were captioned the 12 largest
  // (sealed3-ur-world-map, Qwen3.5-9B, 2026-11-27). The plate prints the count, which is always true.
  if (typeof beat.scope === "function") {
    let said;
    try {
      said = String(beat.scope(12, 237));
    } catch {}
    if (said && RANK_CLAIM.test(said)) {
      console.log(`NOTE — scope: "${said}" claims a rank the drawn rows need not hold, so the plate prints the count`);
      beat.scope = scopeSentence(told);
    }
  }
  // The plate's own words print the typographic apostrophe: Qwen3.5-9B typed "dans l'électricité" on a video's axis
  // (gx-bullet, 2026-11-13). The title and the credit are the journalist's, and a data cell keeps its spelling for joins.
  {
    const dataFile = join(here, "data.json");
    const data = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, "utf8")) : {};
    const asData = new Set([...(data.columns ?? []).map((c) => String(c.name)), ...(data.rows ?? []).flat().map(String)]);
    // A language that writes its decimals with a comma prints them so: "Albanie, 100.0 %" closed a French plate
    // (gx-choropleth, 12B and Qwen3.5-9B, 2026-11-14). One or two decimals only, never a run of dotted numbers (a date,
    // a version), so a thousands group is never read as a decimal.
    const comma = /^(fr|de|es|it|pt|pl|nl|cs|sk|sl|hr|ro|ru|uk|tr|sv|fi|da|nb|no|el|hu)/i.test(String(field("language") ?? ""));
    const decimal = (t) => (comma ? t.replace(/(?<![\d.,]|\p{L})(\d+)\.(\d{1,2})(?!\d|\.\d)/gu, "$1,$2") : t);
    // French sets a no-break space before : ; ! ? and % where the model wrote none ("Pologne: 49,1%", mvq73); a time
    // (12:30) and a link (https:) are left alone, and a space already there is kept.
    const french = /^fr/i.test(String(field("language") ?? ""));
    const spaced = (t) => (french ? t.replace(/(?<=[\p{L}\p{N}»)\]])([:;!?])(?=\s|$)/gu, "\u00A0$1").replace(/(?<=\d)%/g, "\u00A0%") : t);
    // A format that already prints its unit, followed by the unit typed again: "highest at 63.8 %%" (sealed2-wp-rwanda-top
    // seeded alt, 12B on Osaurus, 2026-11-26).
    const once = (t) => t.replace(/%(?:[ \u00a0\u202f]?%)+/g, "%");
    const mark = (t) => spaced(decimal(once(t)));
    const curl = (v) => (typeof v === "string" && !asData.has(v) ? mark(trueHalf(v).replace(/(\p{L})'(?=\p{L})/gu, "$1’")) : v);
    // A reading a function prints takes the page's decimal mark even where a data cell spells the same figure: "36.4"
    // stood beside "35,0" (sealed6-gr-summer-maxima, 2026-12-11).
    const reading = (v) => (typeof v === "string" && /^[−-]?\d+\.\d{1,2}$/.test(v) ? decimal(v) : v);
    // A beat's functions (count, share, host, figure) print words the plate draws: normalise what they return.
    const curlAll = (v) =>
      Array.isArray(v) ? v.map(curl) : typeof v === "function" ? Object.assign((...a) => curlAll(reading(v(...a))), { [WRAPPED]: true }) : curl(v);
    // The alt is a function of the drawn rows, so no check reads its words before it is delivered.
    if (typeof beat.alt === "function" && !beat.alt[WRAPPED]) {
      const alt = beat.alt;
      beat.alt = (...args) => trueExceed(soundAlt(alt(...args), field("takeaway"), field("language")), beat.rows);
    } else beat.alt = trueExceed(soundAlt(beat.alt, field("takeaway"), field("language")), beat.rows);
    for (const key of Object.keys(beat)) if (key !== title && key !== source && !beat[key]?.[WRAPPED]) beat[key] = curlAll(beat[key]);
    // A flow map's cards are functions of its readings, held in one object.
    if (beat.cards && typeof beat.cards === "object" && !Array.isArray(beat.cards))
      beat.cards = Object.fromEntries(
        Object.entries(beat.cards).map(([k, v]) => [k, typeof v === "function" ? (...a) => { const out = v(...a); return typeof out === "string" ? trueHalf(unitOnce(out)) : out; } : typeof v === "string" ? trueHalf(unitOnce(v)) : v]),
      );
    if (Array.isArray(beat.gestures))
      beat.gestures = beat.gestures.map((g) => (g && typeof g === "object" ? Object.fromEntries(Object.entries(g).map(([k, v]) => [k, ["note", "card", "label"].includes(k) ? curlAll(v) : v])) : g));
  }
  // The plate may draw a shorter form instead of the takeaway; a 26B wrote those in French under `language: en` (G2).
  const language = String(field("language") ?? "").toLowerCase().slice(0, 2);
  // Every word the plate prints is in that language: the E4B wrote French notes and a Portuguese eyebrow on an English
  // plate (stress-p, 2026-11-12), and Qwen3.5-9B Portuguese shorter title and standfirst forms (stress-p, 2026-11-13),
  // fixed one refusal per render. One refusal names every foreign string, so one edit pass fixes them all.
  // A shorter title form is the takeaway said in fewer words, not another headline: a copy ladder that spends the
  // headline printed "La puissance tient dans peu de sites" for a claim about a hundredth of the sites
  // (gx-proportional-symbol static, Qwen3.5-9B, 2026-11-13). Each form keeps the takeaway's numbers and a third of its words
  // (their first five letters: "cleaned" is "cleaner").
  // It runs after the language check: a form in another language is that refusal's, not this one's.
  const claimKept = () => {
    if (!takeaway || !Array.isArray(beat[title]) || beat[title].length < 2) return;
    const words = (t) => String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/^\d/.test(w));
    const stem = (w) => w.slice(0, 5);
    // A thousands group is one number however it is spaced: "8 900", "8\u202f900" and "8900" are the same figure, and
    // read as 8 and 900 a short form writing it whole was refused (gx-dot-density web, Qwen3.5-9B, mvq61).
    const shownAs = new Map();
    const numbers = (t) => readFigures(t).map((f) => {
      const key = f.grouped ? String(f.magnitude) : f.digits;
      if (!shownAs.has(key)) shownAs.set(key, f.digits.replace(/[\u00a0\u202f\u2009]/g, " "));
      return key;
    });
    // Rows the takeaway lists by name are one set, stated by any of their names or by their count: "Six countries"
    // shortens "…: Cuba, Nicaragua, Bolivia and Mexico, with Rwanda and the United Arab Emirates" (sealed2-wp-half-seats,
    // 12B, 2026-11-25, dropped for 5 of 7 key words, and the plate printed the 32-word takeaway). Function words
    // ("their", "with") carry no claim.
    const table = existsSync(join(here, "data.json")) ? JSON.parse(readFileSync(join(here, "data.json"), "utf8")) : {};
    const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const nameIn = (n, t) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(n)}(?![\\p{L}\\p{N}])`, "iu").test(String(t));
    const names = [...new Set((table.rows ?? []).flat().filter((c) => typeof c === "string" && /\p{L}{2}/u.test(c)))];
    const listed = names.filter((n) => nameIn(n, takeaway));
    const set = listed.length >= 2 ? listed : [];
    const nameWords = new Set(set.flatMap(words));
    const functionWords = new Set(STOPWORDS[language] ?? STOPWORDS[languageOf(takeaway)] ?? []);
    const claim = words(takeaway).filter((w) => !nameWords.has(w) && !functionWords.has(w));
    const statesSet = (form) => set.length > 0 && (set.some((n) => nameIn(n, form)) || countWordsIn(form).includes(set.length) || numbers(form).includes(String(set.length)));
    const keyCount = claim.length + (set.length ? 1 : 0);
    // Two years joined by a short word or a dash ("between 2000 and 2024", "1990–2023") frame the claim: the full form
    // carries that period and a shorter one may drop it. A lone year ("more than in 1990") is what the claim measures against.
    const period = new Set([...String(takeaway).matchAll(/(?<![\d.,])((?:19|20)\d{2})(?=([^\d]{1,8})((?:19|20)\d{2})(?!\d|[.,]\d))/g)].flatMap((m) => [m[1], m[3]]));
    const figures = numbers(takeaway).filter((n) => !period.has(n));
    const keeps = (form) => {
      const said = new Set(words(form).map(stem));
      const shown = numbers(form);
      return figures.every((n) => shown.includes(n)) && (!keyCount || (claim.filter((w) => said.has(stem(w))).length + (statesSet(form) ? 1 : 0)) / keyCount >= 1 / 3);
    };
    const forms = beat[title].map((f) => String(f ?? ""));
    const lost = forms.findIndex((f, i) => i > 0 && !keeps(f));
    if (lost > 0) {
      const kept = forms.filter((f, i) => i === 0 || keeps(f));
      const need = Math.ceil(keyCount / 3);
      const shown = numbers(forms[lost]);
      const missing = figures.filter((n) => !shown.includes(n));
      const said = new Set(words(forms[lost]).map(stem));
      const has = claim.filter((w) => said.has(stem(w))).length + (statesSet(forms[lost]) ? 1 : 0);
      const as = (ns) => ns.map((n) => shownAs.get(n) ?? n).join(", ");
      const why = missing.length ? `it leaves out ${as(missing)}` : `it keeps ${has} of the ${need} key words it needs`;
      // DROPPED, NOT REFUSED: the value that works is the title without the forms that lose the claim, so the code
      // applies it. Qwen3.5-9B rewrote the lost form's words render after render and never put 8 900 back (gx-dot-density
      // scrolly, mvq82 and mvq83); the note still says what a shorter form needs, for a beat that wants one.
      beat[title] = kept;
      console.log(`NOTE — title: its form ${lost + 1}, "${norm(forms[lost])}", drops the takeaway's claim${figures.length ? ` (${as(figures)})` : ""}: ${why}, so it is not printed. A shorter form says the takeaway in fewer words: every number${figures.length ? ` (${as(figures)})` : ""} and at least ${need} of these words: ${claim.join(", ")}${set.length ? `, and the ${set.length} rows it lists (a name or their count)` : ""}. The title prints: ${JSON.stringify(kept)}`);
    }
  };
  if (!STOPWORDS[language]) return (claimKept(), titleInTwoLines(beat, here, takeaway, { title, standfirst }));
  // A row or series name copied from the data is the journalist's data, not the plate's words.
  const dataPath = join(here, "data.json");
  const table = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, "utf8")) : {};
  const cells = new Set([...(table.columns ?? []).map((c) => String(c.name)), ...(table.rows ?? []).flat().map(String)]);
  // The beat's own credit, copied into a note, is names and a publication's title: nothing to translate (gx-waterfall).
  const credited = [beat[source] ?? [], credit ?? []].flat().map((f) => String(f).trim()).filter(Boolean);
  const unlabelled = (t) => String(t).trim().replace(/^(?:sources?|données|data|fuentes?|quellen?|fonti?|fontes?|bron(?:nen)?)\s*:\s*/i, "");
  const isForeign = (text) => {
    if (cells.has(text)) return false;
    if (unlabelled(text).length >= 12 && credited.some((c) => c.includes(unlabelled(text)))) return false;
    const said = languageOf(text);
    if (said) return said !== language;
    // A note too short for languageOf ("214 contra 96", "de 394": Qwen3.5-9B on an English plate, stress-p 2026-11-13)
    // is foreign when it holds a function word no English plate prints. Only these: the broad lists hold words an
    // English plate does print ("per cent", "as", "en", "CHE"), 21 false refusals over 238 delivered beats.
    // A particle inside a name ("Rio de Janeiro") is the name's, not the note's.
    if (language !== "en") return false;
    const words = String(text).replace(/\p{Lu}\p{L}*\s+(?:\p{Ll}{1,3}\s+)+(?=\p{Lu})/gu, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
    return words.some((w) => NOT_ENGLISH.has(w));
  };
  // The kit's class reading is the worked example's French sentence; a student copies it and translates the label only
  // (sealed5-cc-latam-map rerun, Gemma 12B, 2026-11-30: refused 3x). It is the kit's words, so the code writes them.
  if (Array.isArray(beat.reading) || typeof beat.reading === "string") {
    const forms = [beat.reading].flat();
    const local = CLASS_READING[language];
    if (local && forms.some((f) => typeof f === "string" && CLASS_WORDS.test(f) && isForeign(f))) {
      beat.reading = forms.map((f, i) => (typeof f === "string" && CLASS_WORDS.test(f) && isForeign(f) ? local[i === 0 && forms.length > 1 ? 0 : 1] : f));
      console.log(`NOTE — reading: the kit's class reading is written in the storyboard's language (${language}): ${JSON.stringify(beat.reading)}`);
    }
  }
  // The title's and standfirst's first forms are held above in the journalist's own words; the credit is the storyboard's.
  const held = new Set([title, standfirst, source, "rows", "check", "format", "alt"]);
  const strays = [];
  const walk = (value, path) => {
    if (typeof value === "string") strays.push([path, value]);
    else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
  };
  // A shorter standfirst form is a fallback for room: one in another language (the kit's English short form left in a
  // Polish beat, sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-10, refused 3x) goes, and the first form stands.
  if (Array.isArray(beat[standfirst]) && beat[standfirst].length > 1) {
    const [first, ...rest] = beat[standfirst];
    const kept = rest.filter((form) => !(typeof form === "string" && isForeign(form)));
    if (kept.length < rest.length) {
      console.log(`NOTE — ${standfirst}: dropped the shorter forms not in the storyboard's language (${language}): ${rest.filter((f) => !kept.includes(f)).map((f) => JSON.stringify(f)).join("; ")}`);
      beat[standfirst] = [first, ...kept];
    }
  }
  for (const key of [title, standfirst]) [beat[key]].flat().slice(1).forEach((form, i) => typeof form === "string" && strays.push([`${key}[${i + 1}]`, form]));
  for (const [k, v] of Object.entries(beat)) if (!held.has(k)) walk(v, k);
  const foreign = strays.filter(([, text]) => isForeign(text));
  if (!foreign.length) return (claimKept(), titleInTwoLines(beat, here, takeaway, { title, standfirst }));
  const titled = foreign.some(([path]) => path.startsWith(`${title}[`));
  const list = foreign.map(([path, text]) => `${path} is "${text}"`).join("; ");
  throw new Error(
    `${titled ? `the title's shorter forms must be in the storyboard's language (${language}), like the takeaway. ` : ""}${list}: not in the storyboard's language (${language}). Rewrite each of them in that language${titled ? ` (each shorter title form as a shortening of "${takeaway}")` : `, like the takeaway "${takeaway}"`}.`,
  );
}

/**
 * An eyebrow word spelt as another language spells one of the story's own words takes the story's spelling: an English
 * video's eyebrow read "PARLEMENT" for the takeaway's "parliaments" (sealed2-wp-world-rise seeded, 12B, 2026-11-26) — one
 * word, which no function-word reading can place. Only a long word two edits from a story word (or its singular), with
 * the same first and last three letters (a different ending is an inflection: "Europe" and "européen", "country" and
 * "counted") is respelt; the eyebrow's case is kept.
 */
function storySpelling(beat, field) {
  if (typeof beat.eyebrow !== "string") return;
  // A part of the eyebrow that names a place names it in the story's language: an English chart's eyebrow read
  // "Urbanisation · Monde", the French worked example's place (sealed3-ur-china-india, Qwen3.5-9B, 2026-11-27).
  const told = String(field("language") ?? "").toLowerCase().slice(0, 2);
  if (told) {
    const placed = beat.eyebrow.replace(/[^·|/•–—]+/gu, (part) => {
      const said = placeNameIn(part.trim(), told);
      if (!said) return part;
      const cased = part.trim() === part.trim().toUpperCase() ? said.toUpperCase() : said;
      return part.replace(part.trim(), cased);
    });
    if (placed !== beat.eyebrow) {
      console.log(`NOTE — eyebrow: "${beat.eyebrow}" names a place in another language than the story's (${told}): printed "${placed}"`);
      beat.eyebrow = placed;
    }
  }
  const story = [field("takeaway"), field("limits"), field("subject")].filter((t) => typeof t === "string").join(" ").toLowerCase();
  const said = [...new Set(story.split(/[^\p{L}]+/u).filter((w) => w.length >= 5))];
  if (!said.length) return;
  const forms = [...new Set(said.flatMap((w) => (w.endsWith("s") ? [w, w.slice(0, -1)] : [w])))];
  const fixed = beat.eyebrow.replace(/\p{L}{6,}/gu, (word) => {
    const w = word.toLowerCase();
    const near = forms.filter((s) => s.slice(0, 3) === w.slice(0, 3) && s.slice(-3) === w.slice(-3) && editDistance(s, w) <= 2).sort((a, b) => editDistance(a, w) - editDistance(b, w))[0];
    if (!near) return word;
    return word === word.toUpperCase() ? near.toUpperCase() : /^\p{Lu}/u.test(word) ? near[0].toUpperCase() + near.slice(1) : near;
  });
  if (fixed === beat.eyebrow) return;
  console.log(`NOTE — eyebrow: "${beat.eyebrow}" spells a word of the story as another language does: printed "${fixed}"`);
  beat.eyebrow = fixed;
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Function words of other languages that no English plate prints, read on notes too short for languageOf. */
const NOT_ENGLISH = new Set(["de", "des", "du", "le", "les", "et", "em", "da", "dos", "das", "contra", "und", "der", "mit", "von", "para", "com", "mais", "del", "los", "más"]);

/** Function words that tell a headline's language apart (no figures, no names). */
const STOPWORDS = {
  en: ["the", "and", "of", "in", "to", "a", "is", "are", "than", "more", "less", "all", "its", "their", "from", "at", "on", "with", "yet", "but", "lost", "gained", "across", "each", "into", "one"],
  fr: ["le", "la", "les", "des", "du", "de", "et", "en", "un", "une", "plus", "moins", "chez", "eux", "tous", "toutes", "sont", "est", "que", "qui", "aux", "au", "sur", "dans", "pour"],
  de: ["der", "die", "das", "und", "ist", "sind", "mehr", "weniger", "alle", "ein", "eine", "im", "mit", "von", "zu", "auf", "als"],
  es: ["el", "los", "las", "del", "y", "es", "son", "más", "menos", "todos", "una", "con", "por", "para", "que"],
  it: ["il", "lo", "gli", "della", "dei", "e", "è", "sono", "più", "meno", "tutti", "una", "con", "per", "che"],
  pt: ["o", "os", "as", "do", "da", "dos", "das", "e", "é", "são", "mais", "menos", "todos", "uma", "com", "por", "para", "que", "em"],
  nl: ["de", "het", "een", "en", "is", "zijn", "meer", "minder", "alle", "van", "met", "op", "voor", "dan"],
  // sealed6-pl-exports-partners (Qwen3.5-9B, 2026-12-09): a Polish sentence's two "to" read as English with no Polish list.
  pl: ["i", "w", "z", "na", "do", "to", "się", "nie", "jest", "są", "oraz", "od", "po", "za", "przez", "dla", "że", "jak", "niż", "każdy", "więcej", "mniej", "roku"],
};

/** The language a short text is most clearly written in, or null when no language leads by two function words. */
// Function words of another language that are also English words a plate prints ("children per woman", "as of 2023"):
// they say nothing about which language a note is in.
const ENGLISH_TOO = new Set(["per", "plus", "as", "do", "die", "son", "met", "van"]);

function languageOf(text) {
  const words = String(text).toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const scores = Object.entries(STOPWORDS).map(([lang, list]) => [lang, words.filter((w) => list.includes(w) && (lang === "en" || !ENGLISH_TOO.has(w))).length]).sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= 2 && scores[0][1] - scores[1][1] >= 2 ? scores[0][0] : null;
}

/** Every drawn value is a number (a cell in another digit system once concatenated instead of adding). */
export function assertNumbers(entries, label = "values") {
  const bad = entries.filter(([, v]) => typeof v !== "number" || !Number.isFinite(v));
  if (!bad.length) return;
  const shown = bad.slice(0, 3).map(([k, v]) => `${k}=${typeof v === "number" ? String(v) : JSON.stringify(v)}`).join(", ");
  // A NaN already went through Number(): the arithmetic that made it read a cell that is not a number — a text
  // column swept into a sum (mvg105: names.slice(3) took Entity_fr in), or an empty cell. Asking for Number() again loops.
  if (bad.every(([, v]) => typeof v === "number"))
    throw new Error(`${label} are NaN or infinite: ${shown}. The arithmetic that made them read a cell that is not a number — a text column swept into a sum or a ratio (list the numeric columns by name instead of slicing the header), an empty cell, or a division by zero. Name each column the computation reads`);
  throw new Error(`${label} hold values that are not numbers: ${shown}. Convert them with Number(), or leave out the rows the data cannot give (say so in the standfirst)`);
}

/** Value labels a reader can tell apart (a per-resident rate once printed 0,004 on every bar). */
export function assertLegibleLabels(values, format, drawn = values) {
  // sealed2-wp-world-rise (12B, 2026-11-25): format() replaced the decimal point with a space and printed "27 0".
  // A space before one or two digits never groups thousands.
  const spaced = drawn.find((v) => /\d[   ]\d{1,2}(?!\d)/.test(String(format(v))));
  if (spaced !== undefined)
    throw new Error(`format() prints ${spaced} as "${format(spaced)}": a space is not a decimal mark, and a reader takes it for two numbers. Print "${String(format(spaced)).replace(/(\d)[ \u00a0\u202f](\d{1,2})(?!\d)/, "$1.$2")}" (a point, or a comma in French): drop the .replace() that swaps the point for a space`);
  // Rows rounded before they are drawn: a 12B wrote Math.round(beds / population * 1000), every region became 4, and
  // the plate could no longer show the subject third.
  if (values.length >= 4 && values.every(Number.isInteger) && new Set(values).size * 2 <= values.length)
    throw new Error(`the rows' values tie (${values.slice(0, 4).join(", ")}…): they were rounded before drawing. Keep the computed value unrounded in rows (no Math.round) and let format() choose the decimals`);
  if (values.every((v) => Math.abs(v) < 0.1))
    throw new Error(`every value is below 0.1 (${values.slice(0, 3).join(", ")}): draw the rate per 1,000, 10,000 or 100,000 (multiply the values) so the labels read as whole numbers, and say the base in the standfirst or unit`);
  // A 12B video printed CO₂ to the last tonne ("12,289,037,000 t") where the worked example reads "12,3 Gt".
  const digits = (t) => (String(t).match(/\d/g) ?? []).length;
  if (values.every((v) => Math.abs(v) >= 1e7) && values.every((v) => digits(format(v)) >= 8)) {
    const [scale, word] = Math.min(...values.map(Math.abs)) >= 1e9 ? [1e9, "billions"] : [1e6, "millions"];
    throw new Error(`every value is printed to 8 digits or more (${format(values[0])}): draw them in ${word} (divide by ${scale.toExponential(0).replace("e+", "e")}) and say it in the unit (e.g. "Gt", "million"), so the labels read at a glance`);
  }
  // Only labels printed together must read apart (`drawn`): a line's neighbouring years never are.
  const labels = new Set(drawn.map((v) => format(v)));
  const distinct = new Set(drawn).size;
  if (labels.size < Math.min(distinct, drawn.length) * 0.75)
    throw new Error(`format() prints ${distinct} different values as only ${labels.size} labels (${[...labels].slice(0, 3).join(", ")}): show enough decimals, or rescale, so different marks read differently`);
}

/**
 * The beat's format with a value of eight digits or more printed in millions or billions: "458 017 860 passagers" reads
 * "458,0 M passagers". The scale is the kit's to choose, not a refusal (gx-bump-ranking-over-time, 2026-11-22: the
 * student was asked to divide by 1e6). The beat's decimal mark and its words around the figure are kept.
 */
export function compactLarge(format, language) {
  if (typeof format !== "function" || format.compacted) return format;
  const out = (v) => {
    const s = String(format(v));
    const n = Number(v);
    if (!Number.isFinite(n) || Math.abs(n) < 1e7) return s;
    const run = /-?\d{1,3}(?:[\s\u00a0\u202f.,'’]\d{3}){2,}(?:[.,]\d+)?|-?\d{8,}(?:[.,]\d+)?/.exec(s);
    if (!run || (run[0].match(/\d/g) ?? []).length < 8) return s;
    const comma = /\d,\d{1,2}(\D|$)/.test(String(format(1.5))) || /\d[\s\u00a0\u202f.]\d{3}/.test(run[0]);
    const own = READER_STRINGS.magnitude[String(language ?? "").toLowerCase().split(/[-_]/)[0]];
    const [scale, word] = Math.abs(n) >= 1e9 ? [1e9, own?.[1] ?? (comma ? "Md" : "B")] : [1e6, own?.[0] ?? "M"];
    const x = n / scale;
    const figure = x.toFixed(Math.abs(x) < 100 ? 2 : 1).replace(".", comma ? "," : ".");
    return `${s.slice(0, run.index)}${figure}${comma || (own && own !== READER_STRINGS.magnitude.en) ? "\u00a0" : ""}${word}${s.slice(run.index + run[0].length)}`;
  };
  out.compacted = true;
  return out;
}

/**
 * The beat's format, with as many decimals as keep distinct values distinct: a 12B printed 4.05, 4.02 and 3.88 as
 * "4", "4", "4" and the render refused six attempts. The kit chooses the decimals rather than refusing (Rémy: the
 * gesture kit never fails on the data's shape); the decimal mark and grouping are read from the beat's own format.
 */
export function legibleFormat(values, format, texts = []) {
  return groupThousands(evenDecimals(legibleDigits(values, format), values), texts);
}

/**
 * A format that prints a figure of four digits or more without grouping ("Kuwait 3850.5 %" under a title of "3,850.5",
 * sealed6-me-water-stress, Qwen3.5-9B, 2026-12-09) groups it as the beat's own texts do, else by its decimal mark: a
 * comma after a point, a narrow space after a comma. Any other output is left as the beat wrote it.
 */
export function groupThousands(format, texts = []) {
  if (typeof format !== "function") return format;
  let probe = "";
  try {
    probe = String(format(1234567.5));
  } catch {
    return format;
  }
  if (!/123456[78]/.test(probe)) return format;
  const said = texts.map(String).join(" ").match(/\d([ ,\u00a0\u202f.])\d{3}(?!\d)/);
  const decimalComma = /\d,\d/.test(String(format(1.5)));
  const group = said && !(said[1] === "." && !decimalComma) && !(said[1] === "," && decimalComma) ? said[1] : decimalComma ? "\u202f" : ",";
  // Only the figure that is the value's own: a year or a count the format also prints stays as written.
  return (v) => {
    const whole = String(Math.trunc(Math.abs(Number(v))));
    return String(format(v)).replace(/\d+(?:[.,]\d+)?/g, (num) => {
      const m = /^(\d+)([.,]\d+)?$/.exec(num);
      return !m || m[1].length < 4 || (m[1] !== whole && m[1] !== String(Math.round(Math.abs(Number(v))))) ? num : `${m[1].replace(/\B(?=(\d{3})+$)/g, group)}${m[2] ?? ""}`;
    });
  };
}

function legibleDigits(values, format) {
  const collapsed = (f) => new Set(values.map((v) => f(v))).size < Math.min(new Set(values).size, values.length) * 0.75;
  if (!collapsed(format)) return format;
  // A compact format ("1.2M") shows no grouping; whole counts then read best grouped (runs 36 and 38: "406220.0").
  const decimalComma = /\d,\d/.test(String(format(1.5)));
  const group = String(format(1234567)).match(/^1([^\d])234/)?.[1] ?? (/1234567/.test(String(format(1234567))) ? "" : decimalComma ? "\u202f" : ",");
  // A format with no decimals shows no decimal mark: a space or point grouping thousands (pl, de, fr) implies a comma.
  const comma = decimalComma || (group !== "" && group !== ",");
  for (let d = values.every((v) => Number.isInteger(Number(v))) ? 0 : 1; d <= 4; d++) {
    const f = (v) => {
      const [whole, part] = Math.abs(Number(v)).toFixed(d).split(".");
      return `${Number(v) < 0 ? "-" : ""}${whole.replace(/\B(?=(\d{3})+$)/g, group)}${part ? `${comma ? "," : "."}${part}` : ""}`;
    };
    if (!collapsed(f)) return f;
  }
  return format;
}

/**
 * The beat's format with labels printed together at one precision: a format that strips a trailing ".0" printed "World
 * 27" beside "Europe 32.6" (sealed2-wp-world-rise seeded, 12B, 2026-11-26). Only a plain figure whose value IS the reading
 * at the others' decimals gets its zeros back; any other output is left as the beat wrote it.
 */
export function evenDecimals(format, values) {
  if (typeof format !== "function" || !Array.isArray(values) || values.length < 2) return format;
  // A unit around the figure ("55%", "$12.5") is kept; a grouped figure ("1,234.5") is left as the beat wrote it.
  const PLAIN = /^([^\d]*?)(-?\d+)(?:([.,])(\d+))?([^\d.,]*)$/u;
  const read = values.map((v) => String(format(v)).match(PLAIN));
  // Each label must BE its value: "2,000" for 2000 is a thousands group, not 2.000.
  const reads = (m, v) => m && Math.abs(Number(`${m[2]}.${m[4] ?? "0"}`) - v) <= 0.5 * 10 ** -(m[4] ?? "").length + 1e-9;
  if (read.some((m, i) => !reads(m, Number(values[i])))) return format;
  const d = Math.max(...read.map((m) => (m[4] ?? "").length));
  const mark = read.find((m) => m[3])?.[3];
  if (!d || !mark) return format;
  return (v) => {
    const out = String(format(v));
    const m = out.match(PLAIN);
    // Only the labels printed together: an axis tick 10 stays "10".
    if (!values.includes(v) || !m || (m[4] ?? "").length >= d || Number(Number(v).toFixed(d)) !== Number(`${m[2]}.${m[4] ?? "0"}`)) return out;
    return `${m[1]}${m[2]}${mark}${(m[4] ?? "").padEnd(d, "0")}${m[5]}`;
  };
}

/**
 * The beat's format with each value printed at the decimals the title gives the same figures: `${v}` printed "Malta
 * 1.098" under a title stating 1.10 (sealed2-fr-europe-lowest, 12B, 2026-11-24). Only a label whose first figure IS the
 * raw value and carries more decimals than the title's is rounded, or one rounded to fewer; the title's decimal mark is kept. The kit chooses,
 * it does not refuse (the never-fail rule), and a rounding that would print different values alike is not applied.
 */
export function titleDecimals(format, titles, values) {
  if (typeof format !== "function" || !values.length) return format;
  const stated = titles.flatMap((t) => [...String(t).matchAll(/(?<![\p{L}\d.,])(\d+)([.,])(\d+)(?![\p{L}\d])/gu)])
    .map((m) => ({ n: Number(`${m[1]}.${m[3]}`), d: m[3].length, comma: m[2] === "," }))
    .filter((s) => values.some((v) => Number(Math.abs(Number(v)).toFixed(s.d)) === s.n));
  if (!stated.length) return format;
  const d = Math.max(...stated.map((s) => s.d));
  const comma = stated.some((s) => s.comma);
  const out = (v) => {
    const s = String(format(v));
    const m = /-?\d+(?:[.,](\d+))?/.exec(s);
    if (!m) return s;
    const shown = Number(m[0].replace(",", "."));
    const places = m[1]?.length ?? 0;
    // More decimals than the title's: only the raw value is rounded. Fewer: only a rounding of the value that lost what
    // the title states — "France 13 %" under a title giving 12.5 (sealed3-ob-europe-map, Qwen3.5-9B, 2026-11-27).
    const longer = places > d && Math.abs(shown - Number(v)) <= 1e-9;
    const shorter = places < d && Math.abs(shown - Number(v)) > 1e-9 && Math.abs(shown - Number(Number(v).toFixed(places))) <= 1e-9;
    if (!longer && !shorter) return s;
    return `${s.slice(0, m.index)}${Number(v).toFixed(d).replace(".", comma ? "," : ".")}${s.slice(m.index + m[0].length)}`;
  };
  const distinct = (f) => new Set(values.map((v) => f(v))).size;
  // As legibleFormat: a quarter of the values printing alike is too many (a map names a few; its scale reads them all).
  return distinct(out) < distinct(format) * 0.75 ? format : out;
}

/**
 * The power of ten the drawn values must be multiplied by to read in the title's unit, or 0. A Qwen line divided data's
 * per cent column by 100, so the axis and the end labels read 0.2…0.6 under a title giving 28.8 and 57.8 per cent
 * (sealed3-ur-world-half, video, 2026-11-27); the headline check skips per cent figures, so nothing refused it. Only
 * a title none of whose figures any value reads at its own scale, and at least one reads at one other, is followed.
 * Years are not figures.
 */
export function titleScale(values, titles) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return 0;
  const figures = titles.flatMap((t) => [...String(t).matchAll(/(?<![\p{L}\d.,])(\d+)(?:[.,](\d+))?(?![\p{L}\d])/gu)])
    .map((m) => ({ n: Number(`${m[1]}.${m[2] ?? 0}`), d: m[2]?.length ?? 0 }))
    .filter((f) => f.n > 0 && !(f.d === 0 && f.n >= 1700 && f.n <= 2100));
  if (!figures.length) return 0;
  const reads = (k) => figures.filter((f) => finite.some((v) => Number((Math.abs(v) * 10 ** k).toFixed(f.d)) === f.n)).length;
  if (reads(0)) return 0;
  const best = [-9, -6, -3, -2, -1, 1, 2, 3, 6, 9].map((k) => ({ k, n: reads(k) })).reduce((a, b) => (b.n > a.n ? b : a));
  return best.n ? best.k : 0;
}

/**
 * A sentence placing the map's key ("its bounds are printed below the map") says where the key is, which the layout
 * decides, not the beat: the kits' own example said "sous la carte" and two sealed3 runs copied it over a key set left
 * of the map (sealed3-ob-europe-map, both students, 2026-11-27). The key is named instead of placed.
 */
const KEY_PLACED = [
  [/\b(printed|shown|given|listed|marked)\s+(?:below|under|beneath|above|beside|next to|to the (?:left|right) of)\s+the map\b/giu, "$1 in the key"],
  [/\b(imprimée?s?|indiquée?s?|donnée?s?|affichée?s?|lisibles?)\s+(?:sous|au-dessus de|à côté de|à (?:gauche|droite) de)\s+la carte\b/giu, "$1 dans la légende"],
];
export function keyNotPlaced(text) {
  if (Array.isArray(text)) return text.map(keyNotPlaced);
  if (typeof text !== "string") return text;
  return KEY_PLACED.reduce((s, [re, to]) => s.replace(re, to), text);
}

/**
 * Each axis tick, printed, must read as its own value: a Qwen tickFormat divided by 10,000 and wrote "k", so the
 * 350,000 tick read "35k" (population-pyramid web, mvq100). A label that is not a figure (a word) is left alone.
 */
const SCALE = { "": 1, k: 1e3, K: 1e3, M: 1e6, Mio: 1e6, mn: 1e6, Md: 1e9, G: 1e9, B: 1e9, bn: 1e9 };
export function assertTicksSayTheirValue(ticks, tickFormat) {
  for (const v of ticks) {
    const label = String(tickFormat(v));
    const m = label.replace(/[\s  ]/g, "").replace(/^[−–]/, "-").match(/^(-?)([\d.,']+)(Mio|mn|Md|bn|[kKMGB])?(%)?$/);
    if (!m) continue;
    const [, sign, digits, suffix = "", percent] = m;
    // "350,000" groups and "17,5" is a decimal: a figure matches if either reading of its marks does.
    const readings = [digits.replace(/[,']/g, ""), digits.replace(/[.']/g, "").replace(",", "."), digits.replace(/[,'.](?=\d{3}(\D|$))/g, "").replace(",", ".")];
    const ok = readings.some((d) => {
      const n = Number(d);
      if (!Number.isFinite(n)) return false;
      const place = 10 ** -((d.split(".")[1] ?? "").length);
      const printed = (sign ? -n : n) * SCALE[suffix];
      const slack = (place / 2) * SCALE[suffix] + 1e-9;
      return [Math.abs(v), v, ...(percent ? [v * 100, Math.abs(v) * 100] : [])].some((want) => Math.abs(Math.abs(printed) - Math.abs(want)) <= slack);
    });
    if (!ok) {
      const example = suffix ? `(v) => \`\${fr(v / ${SCALE[suffix]})}${suffix}\`` : "(v) => fr(v)";
      throw new Error(`tickFormat prints the tick ${v} as "${label}", which reads as another value: make the label say ${v} at the scale its suffix names, e.g. tickFormat: ${example}`);
    }
  }
}

/**
 * The beat's check(), its refusal saying which side may be wrong: a 12B's check() threw "Mazowieckie is rank 3",
 * which is the takeaway itself, and three attempts went to editing the data rather than the inverted condition.
 */
export function runCheck(beat, here = process.argv[1] ? dirname(process.argv[1]) : undefined) {
  try {
    beat.check();
  } catch (error) {
    const message = String(error?.message ?? error);
    /** A CHECK THE KIT DERIVED FROM THE RECORDED CLAIM IS NOT THE MODEL'S TO FIX: "check() is inverted — fix its
     *  condition" sent Qwen back to data.json three times for a check beat.mjs no longer writes
     *  (sealed2-fr-europe-lowest, 2026-11-25). */
    if (beat.check?.byKit)
      throw new Error(`the data contradicts the journalist's recorded claim: ${message}. This check is the kit's, derived from STORYBOARD.md, not beat.mjs's: no edit to beat.mjs changes it — reply that the claim needs the journalist`);
    // The same figure twice ("99.5%, expected 99.5%"): an exact === on a computed value that only rounds to it.
    const figures = (message.match(/\d+(?:[.,]\d+)?/g) ?? []).map((d) => d.replace(",", "."));
    const sameTwice = figures.some((f, i) => f.includes(".") && figures.indexOf(f) !== i);
    // A computed value against the takeaway's rounded figure ("681.8123 km, not 682"): equal at the figure's own
    // precision, so the data agrees with the takeaway and only the comparison was exact (contour-isoline, 2026-11-21
    // repair replay). Rémy: leave a rounding margin. The check passes and says so; a real gap still refuses.
    const rounds = (raw, to) => {
      const d = (to.split(".")[1] ?? "").length;
      return raw.includes(".") && (raw.split(".")[1] ?? "").length > d && Math.abs(Number(raw) - Number(to)) <= 0.5 * 10 ** -d;
    };
    const pair = figures.length === 2 ? (rounds(figures[0], figures[1]) ? figures : rounds(figures[1], figures[0]) ? [figures[1], figures[0]] : null) : null;
    if (pair) {
      console.log(`NOTE — check(): ${pair[0]} rounds to ${pair[1]}, the takeaway's figure, so the data agrees with it; compare at that precision (Math.round), never ===`);
      return;
    }
    // A check comparing decimal figures none of which the takeaway states read rows the takeaway is not about: check()
    // was right and the rows were another month (sealed5-us-nevada-spike, Qwen3.5-9B, 2026-11-30: "5.3 against 22.7"
    // under a takeaway of 30.5; told "check() is inverted — fix its condition, not the data", it edited check()).
    const takeaway = here ? front(here)?.("takeaway") : undefined;
    const stated = (takeaway?.match(/\d+(?:[.,]\d+)?/g) ?? []).map((d) => d.replace(",", "."));
    const decimals = figures.filter((f) => f.includes("."));
    const agrees = (f) => stated.some((s) => Math.abs(Number(f) - Number(s)) <= 0.5 * 10 ** -(s.split(".")[1] ?? "").length + 1e-9);
    if (!sameTwice && stated.length && decimals.length && !figures.some(agrees))
      throw new Error(`check() threw: ${message}. The takeaway states ${stated.join(", ")}, and check() compares ${decimals.join(", ")}, none of them: the rows beat.mjs reads are not the ones the takeaway is about (another month, series or column). Fix the filter that builds them — compare it with data.json's values — and leave check() as it is`);
    if (sameTwice)
      throw new Error(`check() threw: ${message}. Both sides print the same figure: the computed value only rounds to it, so compare with a tolerance, e.g. Math.abs(value - expected) > 0.05, never ===`);
    throw new Error(`check() threw: ${message}. If that is what the takeaway says, check() is inverted: it must throw only when the data contradicts the takeaway — fix its condition, not the data`);
  }
}

/** One point per x: several rows per year drawn as one series zig-zags (three location groups, once). */
export function assertOnePerX(points, x = "year") {
  const seen = new Map();
  for (const p of points) seen.set(p[x], (seen.get(p[x]) ?? 0) + 1);
  const doubled = [...seen].filter(([, n]) => n > 1);
  if (doubled.length)
    throw new Error(`data holds ${doubled[0][1]} values for ${doubled[0][0]} (and ${doubled.length - 1} other(s)): filter data.json's rows to ONE series — read its other columns — so each ${x} has one value`);
}

/**
 * Most figures the headline states at the scale of the drawn values are among them (or their total): a
 * beat once drew the inside-built-up-areas series (17 to 119) under a takeaway that says 36 to 214. A
 * takeaway may state a figure the plate does not draw, so only a majority missing refuses.
 */
const AGE_BEFORE = /(?:\baged?|\bages|\bâgée?s?(?: de)?|\bthe age of)\s*$/iu;
const AGE_AFTER = /^(?:\s*\+|\s+(?:and|or) (?:over|older|above|younger)\b|[- ]years?[- ]old|-year-olds?\b|\s+ans (?:et|ou) (?:plus|moins)\b|\s+(?:à|to|-)\s*\d+\s+(?:ans|years)\b)/iu;
/** The words a beat's gestures print on the plate (note, label, card): figures there count when the data holds them. */
export const gestureWords = (beat) =>
  (Array.isArray(beat?.gestures) ? beat.gestures : []).flatMap((g) => [g?.note, g?.label, g?.card].filter((t) => typeof t === "string"));

export function assertHeadlineNumbersDrawn(headline, drawn, label = "marks", dataPath = join(import.meta.dirname, "data.json"), { percent = false, field = "title", counts = false, drawnCount, printed = undefined, named = undefined } = {}) {
  // Magnitudes: a title states a loss as "fell 12" against a drawn -12; signed bounds left negatives unchecked.
  const signed = drawn.filter((v) => Number.isFinite(v));
  if (!signed.length) return;
  const values = signed.map(Math.abs);
  const total = Math.abs(signed.reduce((a, b) => a + b, 0));
  // Callers pass the values first and their own figures after (breaks, counts): every running total, so the values'
  // own total is in, whatever follows them.
  let run = 0;
  const totals = signed.map((v) => Math.abs((run += v)));
  const allowed = [...new Set([...values, ...totals])];
  const lo = Math.min(...values) / 2;
  const hi = Math.max(Math.max(...values) * 2, total * 1.2);
  // A digit glued to letters is part of a name (CO2, PM2.5, H2O), not a figure the title states.
  const places = new Map();
  // A figure after "under", "over", "at least"… is a bound the marks sit past, not a value one of them holds.
  const bounds = new Map();
  const said = String(headline);
  const stated = readFigures(said)
    .filter((f) => !f.glued)
    .map((f) => ({ f, pct: said.slice(f.end).match(/^\s*(?:%|per ?cent\b|pour ?cent\b|procent\b)/iu)?.[0] ?? "" }))
    // A "%" figure is usually a share of some total no mark draws, so it is left to the callers whose values ARE
    // percentages (a choropleth of shares): there it is one of the map's readings, and the cartogram's "au kilomètre
    // carré, à 44,9 %" — a figure data.json cannot give — went through unchecked (12B, 2026-11-14).
    .filter(({ pct }) => percent || !pct)
    .map(({ f, pct }) => {
      // "1,509.9" is one figure: read without its decimal tail it was 1,509 and 9 (sealed6-me-water-stress run 2, 12B).
      const n = f.magnitude;
      places.set(n, Math.max(places.get(n) ?? 0, f.decimals));
      const before = said.slice(Math.max(0, f.start - 30), f.start);
      const after = said.slice(f.end + pct.length, f.end + pct.length + 30);
      // An age band ("aged 15 and over", "des 15 ans et plus") defines the measure; no mark draws it
      // (sealed5-br-states-map, Qwen3.5-9B, 2026-11-30).
      if (!pct && (AGE_BEFORE.test(before) || AGE_AFTER.test(after))) return NaN;
      if (BOUND_BELOW.test(before)) bounds.set(n, "below");
      else if (BOUND_ABOVE.test(before)) bounds.set(n, "above");
      return n;
    })
    .filter((n) => !(Number.isInteger(n) && n >= 1700 && n <= 2100) && n >= lo && n <= hi);
  // A round figure ("8 900 centrales") stands for anything it rounds from: its unit is the tolerance.
  const unit = (n) => (Number.isInteger(n) && n >= 100 ? 10 ** (String(n).match(/0*$/)[0].length) : 0);
  // A figure written with decimals stands for what rounds to it: "11.8" is 11.75 to 11.85. At ±0.5 it took Germany's
  // 11.71-point move for France's 11.8-point loss, which no mark drew (gx-connected-scatter, Osaurus, 2026-11-12).
  const near = (v, n) => Math.abs(v - n) <= (places.get(n) ? 0.5 * 10 ** -places.get(n) + 1e-9 : Math.max(0.5, Math.abs(n) * 0.005, unit(n)));
  // A figure the title states is a drawn value, their total, or the sum or gap of two drawn values (a change, a lead).
  // Every one must be: the model's check() used to stand behind the title, and it no longer decides (Lisboa drawn at
  // 150 under a title stating 214 of 394 passed the earlier majority rule).
  // Pairs of drawn values only: a running total paired with a value made almost any figure derivable (Lisboa's 214).
  const pool = [...new Set(values)].slice(0, 1500);
  const pairs = (n) => pool.some((a, i) => pool.some((b, j) => j > i && (near(a + b, n) || near(Math.abs(a - b), n))));
  // With many marks almost every figure is the sum or gap of two of them, and the rule refuses nothing: a connected
  // scatter of 64 TWh readings passed "France lost 11.8 points" (Osaurus, 2026-11-11). Pairs count only where they
  // still exclude most figures in the drawn range; there, a change the title states must be drawn by a gesture.
  const top = Math.max(...values);
  const probes = Array.from({ length: 1001 }, (_, k) => (top * k) / 1000);
  const pairsMean = pool.length <= 200 && probes.filter(pairs).length <= 250;
  // The marks' mean is one figure the plate carries: Qwen3.5-9B's tile cartogram drew forty country shares under
  // "compté par pays, … 65,1 %", their mean, and was refused as drawing nothing that held it (2026-11-15).
  const mean = signed.length > 1 ? Math.abs(signed.reduce((a, b) => a + b, 0) / signed.length) : NaN;
  // An alt counts the places past a threshold ("7 atteignent 94 % ou plus", gx-choropleth, 2026-11-14): a whole number
  // no larger than the marks drawn is a count of some of them.
  const counted = (n) => counts && Number.isInteger(n) && n <= signed.length;
  // A bound holds when a drawn mark sits past it ("all under 0.75" over bars of 0.66 to 0.97: sealed2-fr-korea-lowest).
  const bounded = (n) => (bounds.get(n) === "below" && Math.min(...signed) < n) || (bounds.get(n) === "above" && Math.max(...signed) > n);
  const derivable = (n) =>
    allowed.some((v) => near(v, n)) || near(mean, n) || (pairsMean && pairs(n)) || counted(n) || bounded(n) || namedDatum(n, headline, dataPath, near) || levelOfStep(n, headline, dataPath, near, allowed);
  // A figure a gesture prints on the plate ("Διάμεση: 36,4") that the data holds as a group's aggregate is on the plate
  // and true: a takeaway naming two measures draws one and prints the other (sealed6-gr-summer-maxima, Qwen3.5-9B,
  // 2026-12-09, refused three times for Larissa's median beside bars of maxima).
  const printedFigures = (printed ?? [])
    .filter((t) => typeof t === "string")
    .flatMap((t) => readFigures(t).filter((f) => !f.glued).map((f) => f.magnitude));
  const printedTrue = (n) => printedFigures.some((v) => near(v, n)) && !!groupAggregateHint([n], dataPath, headline);
  const missing = stated.filter((n) => !derivable(n) && !printedTrue(n));
  // The value that works: the title without the clauses that state the missing figures, when any clause is left.
  const clauses = String(headline).split(/\s*;\s*/u);
  const kept = clauses.filter((c) => !missing.some((n) => readFigures(c).some((f) => f.magnitude === n)));
  const shorter = kept.length && kept.length < clauses.length ? ` — or drop the claim; a ${field} that works: "${kept.join(" ; ")}"` : "";
  // A mean just off the stated figure is the takeaway's measure computed differently: Qwen3.5-9B summed five of six
  // low-carbon columns and averaged 65,0 under a title of 65,1 (tile cartogram, 2026-11-15).
  // A figure one group's aggregate holds is that aggregate, not a mean computed differently: the bars of every summer's
  // maxima averaged 42.33 under Kalamata's 2024 maximum of 42.6 (sealed6-gr-summer-maxima run 4, 2026-12-03).
  const close = missing.find((n) => Number.isFinite(mean) && Math.abs(mean - n) <= Math.abs(n) * 0.02 && !groupAggregateHint([n], dataPath, headline));
  if (close !== undefined)
    throw new Error(`the ${field} states ${close}; the drawn ${label} average ${mean.toFixed(2)}, close to it but not it: each mark's measure differs from the one the takeaway counts. Check the columns each mark sums or divides by (one left out, or one too many) until the ${label} average ${close}. The title stays word for word`);
  // A whole number above the places drawn counts rows the plate leaves out (every row of data.json, not the map's).
  const over = counts && Number.isInteger(drawnCount) && missing.find((n) => Number.isInteger(n) && n > drawnCount);
  if (over)
    throw new Error(`the ${field} states ${over}: ${over} counts more ${label} than the ${drawnCount} the map draws — count the ${label} it draws, a value that works: ${drawnCount}`);
  if (missing.length) {
    // Where the kit counts the gestures' words, a takeaway naming two measures keeps its bars and prints the other in a
    // note: the hint naming only "one mark per entity" sent Qwen3.5-9B from maxima to medians and back
    // (sealed6-gr-summer-maxima, 2026-12-09).
    const aggregate = groupAggregateHint(missing, dataPath, headline);
    const twoMeasures = Array.isArray(printed) && aggregate
      ? ` — or, when the takeaway names two measures, keep these ${label} and print ${missing.join(", ")} in a gesture's note on that mark (e.g. { do: "highlight", mark: "<its name>", note: "<word> ${missing[0]}" }): a figure a note prints counts when the data holds it`
      : "";
    throw new Error(`the ${field} states ${missing.join(", ")}, which the drawn ${label} do not contain${shorter}: ${(changeHint(missing, dataPath, headline) ?? aggregate ?? locateStated(missing, stated, dataPath, headline) ?? drawnRowHint(missing, dataPath, named, signed, headline) ?? droppedRowsHint(missing, dataPath, signed) ?? scaleHint(missing, dataPath) ?? computedHint(missing, dataPath) ?? "the rows selected from data.json are probably not the takeaway's series — read its other columns and filter to the one the takeaway is about") + twoMeasures}`);
  }
}

const fold = (t) => String(t).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const cellNumber = (v) => (typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
const isYear = (v) => Number.isInteger(cellNumber(v)) && cellNumber(v) >= 1700 && cellNumber(v) <= 2100;
/** Whether a row's place (a text cell) and its year are both named in the text. */
function rowNamed(row, said) {
  const text = fold(said);
  const word = (w) => new RegExp(`(?<![\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "u").test(text);
  const place = row.some((v) => typeof v === "string" && Number.isNaN(cellNumber(v)) && v.trim().length >= 3 && word(fold(v.trim())));
  const year = row.some((v) => isYear(v) && word(String(cellNumber(v))));
  return { place, year };
}
const tables = new Map();
/**
 * Whether data.json holds the figure for a row whose place and year the title both name: "South Korea's was 4.46 in
 * 1970" over bars of 2023 is a datum the title says, not one the bars must draw (sealed2-fr-korea-lowest, 2026-11-24).
 */
function rowsOf(dataPath) {
  if (!tables.has(dataPath)) {
    try {
      tables.set(dataPath, JSON.parse(readFileSync(dataPath, "utf8")).rows ?? []);
    } catch {
      tables.set(dataPath, []);
    }
  }
  return tables.get(dataPath);
}
function namedDatum(n, headline, dataPath, near) {
  return rowsOf(dataPath).some((row) => {
    if (!Array.isArray(row) || !row.some((v) => !isYear(v) && Number.isFinite(cellNumber(v)) && near(Math.abs(cellNumber(v)), n))) return false;
    const { place, year } = rowNamed(row, headline);
    return place && year;
  });
}

/**
 * Whether the figure is one end of a change a mark draws: the same row's thing holds it in one year the title names
 * and, in another it names, a reading whose gap from it is drawn. "spadła o 43,2 TWh, ze 130,5 do 87,3" over a
 * waterfall drawing coal's −43.2 states coal's two levels, and the title names coal in Polish where data.json says
 * "Coal", so no row is named by its words (sealed6-pl-mix-change, 12B, 2026-12-03).
 */
function levelOfStep(n, headline, dataPath, near, drawn) {
  const rows = rowsOf(dataPath).filter(Array.isArray);
  const said = fold(headline);
  const yearNamed = (row) => row.some((v) => isYear(v) && new RegExp(`(?<!\\d)${cellNumber(v)}(?!\\d)`).test(said));
  const key = (row) => JSON.stringify(row.filter((v) => typeof v === "string" && Number.isNaN(cellNumber(v))));
  const yearOf = (row) => row.find((v) => isYear(v));
  const gapDrawn = (g) => drawn.some((v) => Math.abs(v - g) <= Math.max(0.05, g * 0.005));
  return rows.some((row) => {
    if (!yearNamed(row)) return false;
    return row.some((v, i) => {
      if (isYear(v) || !Number.isFinite(cellNumber(v)) || !near(Math.abs(cellNumber(v)), n)) return false;
      return rows.some((other) => other !== row && key(other) === key(row) && yearOf(other) !== yearOf(row) && yearNamed(other) && Number.isFinite(cellNumber(other[i])) && gapDrawn(Math.abs(cellNumber(v) - cellNumber(other[i]))));
    });
  });
}

/**
 * Which group's aggregate a missing figure is, where data.json holds many rows per group (a station's daily readings):
 * "42.6 is the maximum of tmax_c over Kalamata's rows". Located as one row instead, the refusal sent the 12B to draw
 * 18 July alone (sealed6-gr-summer-maxima web, 2026-12-03).
 */
function groupAggregateHint(missing, dataPath, headline) {
  let columns = [];
  try {
    columns = JSON.parse(readFileSync(dataPath, "utf8")).columns ?? [];
  } catch {
    return undefined;
  }
  const read = groupAggregates(missing, { columns: columns.map((c) => c.name), rows: rowsOf(dataPath) }, headline);
  if (!read) return undefined;
  const { found, by, years } = read;
  const kinds = new Set(found.map((f) => f.kind));
  const said = found.map((f) => `${f.figure} is the ${f.kind} of "${f.column}" over the ${f.count} rows where ${by} = ${JSON.stringify(f.group)}${f.year ? ` in ${f.year}` : ""}`).join("; ");
  // One mark per group cannot be a maximum and a median at once: run 5 drew Kalamata's maximum beside the others'
  // medians. The readings themselves hold both, each group's in its own row.
  if (kinds.size > 1)
    return `${said}. These are two kinds of aggregate (${[...kinds].join(", ")}): draw every reading${years.length ? ` of ${years.join(", ")}` : ""} as its own mark, in its ${by}'s row, so the ${[...kinds].join(" and the ")} are both drawn; never one mark per ${by} that mixes them. The title stays word for word`;
  return `${said}: draw one mark per ${by}, each its aggregate over its own rows${years.length ? ` of ${years.join(", ")}` : ""} (computed in beat.mjs), not one row of data.json. The title stays word for word`;
}

/**
 * Whose change a missing figure is: one thing's readings in two years the title names, apart by that figure. Told only
 * that 43.2 "is computed", the 12B kept drawing a fossil step labelled "Węgiel" for three rounds while coal's own
 * 2015→2025 fall was the figure (sealed6-pl-mix-change, 2026-12-03).
 */
function changeHint(missing, dataPath, headline) {
  const rows = rowsOf(dataPath).filter(Array.isArray);
  const said = fold(headline);
  const named = (y) => new RegExp(`(?<!\\d)${y}(?!\\d)`).test(said);
  const yearOf = (row) => cellNumber(row.find((v) => isYear(v)));
  const names = (row) => row.filter((v) => typeof v === "string" && Number.isNaN(cellNumber(v)));
  for (const n of missing)
    for (const a of rows) {
      if (!named(yearOf(a))) continue;
      for (const b of rows) {
        if (yearOf(b) <= yearOf(a) || !named(yearOf(b)) || JSON.stringify(names(a)) !== JSON.stringify(names(b))) continue;
        const i = a.findIndex((v, k) => !isYear(v) && Number.isFinite(cellNumber(v)) && Number.isFinite(cellNumber(b[k])) && Math.abs(Math.abs(cellNumber(b[k]) - cellNumber(v)) - n) <= Math.max(0.05, n * 0.005));
        if (i >= 0 && names(a).length)
          return `${n} is ${names(a)[0]}'s change from ${yearOf(a)} to ${yearOf(b)} (${cellNumber(a[i])} to ${cellNumber(b[i])}): draw ${names(a)[0]} as a mark of its own — its own step, or the move between its two marks — so that mark carries ${n}. The title stays word for word`;
      }
    }
  return undefined;
}

/**
 * Rows drawn raw under a title, and a format, at a power of ten above: Comtrade's dollars drawn while beat.mjs's own
 * format printed "mld USD" and its title said "102,9 mld USD" (sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-10,
 * refused with the division four times). When a title figure is a row's value, or their total, over 1e3/6/9/12, no
 * title figure is a raw value, and the format prints that row at the title's figure, the rows are divided.
 */
export function rowsAtTitleScale(beat, headline) {
  const rows = beat?.rows;
  if (typeof headline !== "string" || typeof beat.format !== "function" || !Array.isArray(rows) || !rows.length) return;
  if (!rows.every((r) => r && typeof r === "object" && Number.isFinite(r.value))) return;
  const figures = readFigures(headline)
    .filter((f) => !f.glued && !/^\s*%/.test(headline.slice(f.end)))
    .map((f) => ({ text: f.digits, n: f.magnitude, tol: 0.5 * 10 ** -f.decimals + 1e-9 }))
    .filter((f) => Number.isFinite(f.n) && !(Number.isInteger(f.n) && f.n >= 1900 && f.n <= 2100));
  if (!figures.length) return;
  const values = rows.map((r) => r.value);
  const total = values.reduce((a, b) => a + b, 0);
  if (figures.some((f) => values.some((v) => Math.abs(v - f.n) <= f.tol) || Math.abs(total - f.n) <= f.tol)) return;
  // Rows a power of ten BELOW the title's figures: the beat divided once too far ("millions to billions" as / 1e9 drew
  // 0.000315 under "315,0 δισ.", sealed6-gr-debt-change, Qwen3.5-9B, 2026-12-10, told three times to draw "the rate per
  // 1,000"). Refused with that power, not rescaled: beat.mjs computed its cards' figures from the same rows.
  for (const k of [3, 6, 9, 12]) {
    const p = 10 ** k;
    const hit = figures.find((f) => f.n >= 1 && values.some((v) => Math.abs(v * p - f.n) <= f.tol));
    if (!hit) continue;
    const row = rows.find((r) => Math.abs(r.value * p - hit.n) <= hit.tol);
    throw new Error(
      `rows: the title says ${hit.text} and a row holds ${row.value} — every value is the title's figure / 1e${k}: the division that made the rows went 1e${k} too far (millions to billions is / 1e3, not / 1e9). Change the division in beat.mjs, where the rows are computed, to 1e${k} less so the rows, the cards and the labels read ${hit.text}`,
    );
  }
  for (const k of [3, 6, 9, 12]) {
    const p = 10 ** k;
    const hit = figures.find((f) => values.some((v) => Math.abs(v / p - f.n) <= f.tol));
    if (!hit) continue;
    const row = values.find((v) => Math.abs(v / p - hit.n) <= hit.tol);
    const wordAfter = (t, at) => t.slice(at).match(/^\s*([\p{L}$€£¥]+)/u)?.[1];
    const theirs = wordAfter(headline, headline.indexOf(hit.text) + hit.text.length);
    const say = (v) => {
      try {
        return String(beat.format(v));
      } catch {
        return "";
      }
    };
    // The format prints the title's figure and unit for the divided row: the rows are divided and print in that unit.
    // Otherwise (a format of "USD" under "102,9 mld USD", run 9; one that divides by 1e9 itself, run 12; one printing
    // the raw dollars, run 15) the rows are divided all the same, so the parts hold the title's figures, and the format
    // multiplies back: the plate prints what it printed, never "102,9 USD".
    const printed = say(row / p);
    const atTitle = printed.includes(hit.text) && (!theirs || wordAfter(printed, printed.indexOf(hit.text) + hit.text.length) === theirs);
    if (!atTitle) {
      const own = beat.format;
      beat.format = (v) => own(v * p);
    }
    beat.rows = rows.map((r) => ({ ...r, value: r.value / p }));
    console.log(`NOTE — rows: drawn at the title's scale (each value / 1e${k}): the title says ${hit.text}${atTitle ? " and the format prints the rows in that unit" : "; the format prints each value as before"}`);
    return;
  }
}

/**
 * A title figure that is a cell of data.json, or a numeric column's total, written at another power of ten: "102,9 mld
 * USD" over Comtrade's 102929212719 dollars, which the 12B drew divided by a thousand and was then told was "computed
 * (a share, a ratio)" (sealed6-pl-exports-partners run 3, 2026-12-06).
 */
/**
 * A missing title figure that is a cell of a row the plate draws by name, drawn with another value: the beat computes
 * that row wrongly. sealed6-pl-exports-partners run 16 (Qwen3.5-9B, 2026-12-10) summed Germany under `year !== 2024 &&
 * partner !== "Niemcy"` (&& for ||) and was told to divide by 1e9, which was not what was wrong.
 */
export function drawnRowHint(missing, dataPath, named, drawn = [], headline = "") {
  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return undefined;
  }
  const { columns = [], rows = [] } = data;
  if (!rows.length || !Array.isArray(rows[0])) return undefined;
  const numeric = columns.map((_, j) => j).filter((j) => rows.every((r) => Number.isFinite(cellNumber(r[j])) || r[j] === null) && !rows.every((r) => isYear(r[j])));
  // The rows' scale: the power of a thousand that brings the other drawn marks onto their own cells.
  for (const n of missing) {
    const tol = 0.5 * 10 ** -((String(n).split(".")[1] ?? "").length) + 1e-9;
    for (const k of [0, 3, 6, 9, 12]) {
      const p = 10 ** k;
      for (const j of numeric) {
        const row = rows.find((r) => Math.abs(cellNumber(r[j]) / p - n) <= tol);
        if (!row) continue;
        const holds = (v) => [0, 3, 6, 9, 12].some((q) => Math.abs(v * 10 ** q - cellNumber(row[j])) <= Math.abs(cellNumber(row[j])) * 1e-6);
        const mark = Array.isArray(named) ? named.find((m) => row.some((c) => typeof c === "string" && c === m.name)) : undefined;
        // A kit that passes no names: the row the title names, held by no drawn mark at any scale.
        const unnamed = !mark && rowNamed(row, headline).place && !drawn.some((v) => Number.isFinite(v) && holds(Math.abs(v)));
        if (!unnamed && (!mark || !Number.isFinite(mark.value) || holds(mark.value))) continue;
        const where = columns
          .map((c, i) => ({ c, i }))
          .filter(({ i }) => i !== j && (isYear(row[i]) || (typeof row[i] === "string" && new Set(rows.map((r) => r[i])).size > 1)))
          .map(({ c, i }) => `${c.name} = ${JSON.stringify(row[i])}`)
          .join(", ");
        const at = k ? ` / 1e${k}` : "";
        if (unnamed)
          return `${n} is "${columns[j].name}"${at} in the row where ${where}, and no drawn mark holds that cell at any scale: beat.mjs computes that row from other rows than that one, or leaves it out. Draw it as that one cell${at} — check the filter that builds it (a condition joined by && where || is meant lets every other row in)`;
        return `${n} is "${columns[j].name}"${at} in the row where ${where}, and the drawn "${mark.name}" is ${Number(mark.value.toPrecision(6))}: beat.mjs computes "${mark.name}" from other rows than that one. Draw it as that one cell${at} — check the filter that builds it (a condition joined by && where || is meant lets every other row in)`;
      }
    }
  }
  return undefined;
}

export function droppedRowsHint(missing, dataPath, drawn) {
  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return undefined;
  }
  const { columns = [], rows = [] } = data;
  if (!rows.length || !Array.isArray(rows[0])) return undefined;
  const named = columns.findIndex((_, j) => rows.every((r) => typeof r[j] === "string"));
  const numeric = columns.map((_, j) => j).filter((j) => rows.every((r) => Number.isFinite(cellNumber(r[j])) || r[j] === null) && !rows.every((r) => isYear(r[j])));
  for (const n of missing) {
    const tol = 0.5 * 10 ** -((String(n).split(".")[1] ?? "").length) + 1e-9;
    for (const k of [0, 3, 6, 9, 12]) {
      const p = 10 ** k;
      for (const c of numeric) {
        if (Math.abs(rows.reduce((s, r) => s + (cellNumber(r[c]) || 0), 0) / p - n) > tol) continue;
        // The parts are at the whole's scale (some row's value / 1e k is drawn): the whole is short of rows, not of a division.
        const near = (v, r) => Math.abs(v - cellNumber(r[c]) / p) <= Math.max(1e-6, Math.abs(v) * 1e-6);
        if (!rows.some((r) => drawn.some((v) => near(v, r)))) continue;
        const left = rows.filter((r) => !drawn.some((v) => near(v, r)));
        if (!left.length) continue;
        const names = named >= 0 ? left.slice(0, 5).map((r) => `"${r[named]}"`).join(", ") + (left.length > 5 ? ` and ${left.length - 5} more` : "") : `${left.length} rows`;
        const sum = left.reduce((s, r) => s + (cellNumber(r[c]) || 0), 0) / p;
        return `${n} is the total of "${columns[c].name}" over every row of data.json${k ? ` / 1e${k}` : ""}, and the plate leaves out ${names} (${Number(sum.toFixed(3))} together): a part-to-whole draws every row the whole counts — keep them as parts (rows with no name of their own as one part, e.g. "other"), do not filter them out`;
      }
    }
  }
  return undefined;
}

export function scaleHint(missing, dataPath) {
  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return undefined;
  }
  const { columns = [], rows = [] } = data;
  if (!rows.length || !Array.isArray(rows[0])) return undefined;
  const numeric = columns.map((_, j) => j).filter((j) => rows.every((r) => Number.isFinite(cellNumber(r[j])) || r[j] === null) && !rows.every((r) => isYear(r[j])));
  const said = [];
  for (const n of missing) {
    const tol = 0.5 * 10 ** -((String(n).split(".")[1] ?? "").length) + 1e-9;
    for (const k of [3, 6, 9, 12]) {
      const p = 10 ** k;
      const j = numeric.find((c) => rows.some((r) => Math.abs(cellNumber(r[c]) / p - n) <= tol));
      if (j !== undefined) {
        said.push(`${n} is a row's "${columns[j].name}" / 1e${k}`);
        break;
      }
      const t = numeric.find((c) => Math.abs(rows.reduce((s, r) => s + (cellNumber(r[c]) || 0), 0) / p - n) <= tol);
      if (t !== undefined) {
        said.push(`${n} is the total of "${columns[t].name}" over every row / 1e${k}`);
        break;
      }
    }
  }
  if (!said.length) return undefined;
  const k = said[0].match(/1e(\d+)/)[1];
  const col = said[0].match(/"([^"]+)"/)[1];
  return `${said.join("; ")}: the takeaway writes data.json's figures at another scale. Map each row's value to row["${col}"] / 1e${k} (no other division), so the marks are in the takeaway's unit and carry its figures. The title stays word for word`;
}

/**
 * A figure no cell of data.json holds is computed from it (a share, a change in points): no other column will give it.
 * gx-connected-scatter (2026-11-11) titled a share France lost while drawing two TWh columns.
 */
export function computedHint(missing, dataPath) {
  let rows;
  try {
    rows = JSON.parse(readFileSync(dataPath, "utf8")).rows;
  } catch {
    return undefined;
  }
  if (!Array.isArray(rows) || !rows.length) return undefined;
  const cells = rows.flatMap((r) => (Array.isArray(r) ? r : Object.values(r ?? {}))).map(Number).filter(Number.isFinite);
  const absent = missing.filter((n) => !cells.some((c) => Math.abs(Math.abs(c) - n) <= Math.max(0.05, n * 0.005)));
  if (!absent.length) return undefined;
  return `${absent.join(", ")} is in no cell of data.json: it is computed from it (a share, a ratio, a change). Map each row to that computed measure and draw it as the marks: a mark, or the move between two of the same thing's marks, then carries ${absent[0]}. The title stays word for word`;
}

/**
 * Where data.json holds a figure the title states: the column holding most of the title's figures, and the row that
 * holds this one. r8 on Osaurus (2026-11-11): told only to "read its other columns", the 12B rewrote the beat for 25
 * minutes on the inside-built-up-areas rows while 214 sat in the all-locations row of the same column.
 */
export function locateStated(missing, stated, dataPath, headline = "") {
  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return undefined;
  }
  const { columns = [], rows = [] } = data;
  if (!rows.length || !Array.isArray(rows[0])) return undefined;
  const num = (v) => (typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
  const hits = (j, n) => rows.filter((r) => num(r[j]) === n);
  const year = (j) => rows.every((r) => Number.isInteger(num(r[j])) && num(r[j]) >= 1700 && num(r[j]) <= 2100);
  const scored = columns
    .map((c, j) => ({ j, name: c.name, score: stated.filter((n) => hits(j, n).length).length, first: missing.filter((n) => hits(j, n).length).length }))
    .filter((c) => c.first && !year(c.j))
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return undefined;
  const { j, name } = scored[0];
  const n = missing.find((m) => hits(j, m).length);
  // The row whose place the title names, before the first row that merely holds the figure (the Cayman Islands in
  // 1951 for South Korea's 4.46 of 1970: sealed2-fr-korea-lowest).
  const named = (r) => rowNamed(r, headline);
  const found = hits(j, n);
  const row = found.find((r) => named(r).place && named(r).year) ?? found.find((r) => named(r).place) ?? found[0];
  // The cells that tell this row from the others: the year, and every text column with more than one value.
  const keys = columns
    .map((c, k) => ({ c, k }))
    .filter(({ k }) => k !== j && (year(k) || (typeof row[k] === "string" && Number.isNaN(num(row[k])) && new Set(rows.map((r) => r[k])).size > 1)));
  const where = keys.map(({ c, k }) => `${c.name} = ${JSON.stringify(row[k])}`).join(", ");
  const strings = typeof row[j] === "string" ? ` Its cells are strings ("${row[j]}"): draw Number(cell).` : "";
  return `${n} is data.json's column "${name}" in the row where ${where}. Draw that column, filtered to rows like that one${keys.some(({ k }) => !year(k)) ? ` (keep ${keys.filter(({ k }) => !year(k)).map(({ c, k }) => `${c.name} = ${JSON.stringify(row[k])}`).join(", ")})` : ""}.${strings}`;
}

/** When the journalist named the claim's column, the drawn values are that column's (raw beds under a per-resident headline, once). */
export function assertDrawsClaimColumn(drawn, here) {
  const field = front(here);
  const dataPath = join(here, "data.json");
  if (field?.("claimRatio")) return assertDrawsRatio(drawn, here, field("claimRatio"));
  const column = field?.("claimColumn");
  if (!column || !existsSync(dataPath)) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const at = (table.columns ?? []).findIndex((c) => c.name === column);
  if (at < 0) return;
  const held = table.rows.map((r) => Number(String(r[at]).replace(/\s/g, "").replace(",", "."))).filter(Number.isFinite);
  // The column may be drawn in a power-of-ten unit (tonnes as billions of tonnes, a share as a percent):
  // one scale for every drawn value, rounding allowed at the drawn precision.
  const near = (v, h) => Math.abs(h - v) <= Math.max(1e-9, Math.abs(h) * 1e-6, Math.abs(v) < 1e4 ? 0.05 * 10 ** -decimals(v) * 10 : 0);
  const foreignAt = (scale) => drawn.filter((v) => Number.isFinite(v) && !held.some((h) => near(v, h * scale)));
  const scales = Array.from({ length: 25 }, (_, i) => 10 ** (i - 12));
  const best = scales.map((scale) => ({ scale, foreign: foreignAt(scale) })).reduce((a, b) => (b.foreign.length < a.foreign.length ? b : a));
  let { foreign } = best;
  // A comparison draws a second series beside the claim's (pedelecs against bicycles without a motor, r8: both the
  // 12B and the 26B were refused until the cap for drawing the series the storyboard asked for). Values one other
  // column holds at the same scale pass, as long as the claim column is drawn too.
  const columnHolds = (i, v) => table.rows.some((r) => near(v, Number(String(r[i]).replace(/\s/g, "").replace(",", ".")) * best.scale));
  const drawsClaim = drawn.filter(Number.isFinite).length > foreign.length;
  if (foreign.length && drawsClaim && (table.columns ?? []).some((_, i) => i !== at && foreign.every((v) => columnHolds(i, v)))) foreign = [];
  // An empty cell through Number() is 0: the beat drew the column, and its blanks with it (sealed5-us-nevada-spike,
  // Qwen3.5-9B, 2026-11-30). Name them and the filter that drops them.
  const empty = table.rows.filter((r) => r[at] === null || r[at] === undefined || String(r[at]).trim() === "").length;
  if (foreign.length && empty && foreign.every((v) => v === 0) && !held.includes(0))
    throw new Error(
      `${empty} row${empty === 1 ? "" : "s"} of data.json hold${empty === 1 ? "s" : ""} no ${column} (an empty cell), and Number() of an empty cell is 0: they are drawn as 0. Drop them before drawing: .filter((r) => r[${at}] !== null && r[${at}] !== "")`,
    );
  if (foreign.length)
    throw new Error(`the claim is about the column ${column}, but the plate draws values that column does not hold (${foreign.slice(0, 3).join(", ")}): draw ${column}'s values`);
}

const decimals = (v) => (String(v).split(".")[1] ?? "").length;

const cell = (v) => Number(String(v).replace(/\s/g, "").replace(",", "."));

/**
 * A claim on a measure computed from two columns (beds per resident): every drawn value is that ratio at one
 * power-of-ten scale (per resident, per 10,000, a percent). The E4B drew absolute beds under a "third per resident"
 * title (stress-ad, 2026-11-12); the comparison-series exception does not apply, since the numerator is a column.
 */
function assertDrawsRatio(drawn, here, ratio) {
  const dataPath = join(here, "data.json");
  const [top, bottom] = ratio.split(" / ");
  if (!existsSync(dataPath)) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const names = (table.columns ?? []).map((c) => c.name);
  const a = names.indexOf(top);
  const b = names.indexOf(bottom);
  if (a < 0 || b < 0) return;
  const held = table.rows.map((r) => cell(r[a]) / cell(r[b])).filter(Number.isFinite);
  const near = (v, h) => Math.abs(h - v) <= Math.max(1e-9, Math.abs(h) * 0.005, 0.5 * 10 ** -decimals(v));
  const values = drawn.filter(Number.isFinite);
  const scales = Array.from({ length: 25 }, (_, i) => 10 ** (i - 12));
  const foreign = scales.map((s) => values.filter((v) => !held.some((h) => near(v, h * s)))).reduce((x, y) => (y.length < x.length ? y : x));
  if (foreign.length) {
    const first = table.rows.find((r) => Number.isFinite(cell(r[a]) / cell(r[b])));
    const show = first ? ` (${first[0]}: ${cell(first[a])} / ${cell(first[b])} = ${+(cell(first[a]) / cell(first[b])).toPrecision(3)}, or ${+((cell(first[a]) / cell(first[b])) * 10000).toPrecision(3)} per 10,000)` : "";
    throw new Error(`the claim is about ${top} divided by ${bottom}, but the plate draws values that ratio does not hold (${foreign.slice(0, 3).join(", ")}): draw each row's ${top} divided by ${bottom}${show}, at one scale for every row`);
  }
}

/**
 * A card that does not state the figure its picture shows. When it states the same figure at another rounding
 * (format(v, 0) printed 14 for the drawn 13,8 — gx-bullet scrolly, Qwen3.5-9B, 2026-11-13, same refusal 3x), the
 * refusal says so and names the call that prints it as drawn.
 */
export function figureRefusal(where, what, wanted, value, text) {
  const read = (n) => Number(n.replace(",", "."));
  const drawn = value ?? read(String(wanted).replace(/[\s\u00a0\u202f]/g, ""));
  // The same figure rounded otherwise: the drawn value, rounded to the stated figure's decimals, gives it back.
  const near = [...String(text).matchAll(/(?<![\d.,])\d+(?:[.,]\d+)?/g)]
    .map((m) => m[0])
    .find((n) => {
      if (n === wanted || !Number.isFinite(drawn)) return false;
      const places = /[.,](\d+)$/.exec(n)?.[1].length ?? 0;
      return Math.abs(read(n) - Number(drawn.toFixed(places))) < 1e-9;
    });
  const hint = near
    ? `; it states ${near}, the same figure rounded otherwise — a value that works: "${wanted}", printed by format(r.${what}) with no decimals argument`
    : ` — a value that works: a sentence that states "${wanted}"`;
  return `${where} must state ${what} = "${wanted}" — the figure its picture shows${hint}. It says: ${text}`;
}

export const beatHere = (url) => dirname(new URL(url).pathname);

/**
 * A refusal's text, with every error of a failed build spelled out: Bun reports a beat.mjs that does not parse as
 * one AggregateError whose message is only "2 errors building <path>", and the 12B retried three times on that.
 */
/** The whole key of `Two words: value`, when a build error stopped at its second word. */
function spacedKey(e) {
  const found = e?.position && /^Expected "\}" but found "([A-Za-z][\w-]*)"$/.exec(String(e.message ?? ""));
  if (!found) return null;
  const line = String(e.position.lineText ?? "");
  const at = e.position.column ? e.position.column - 1 : line.indexOf(found[1]);
  const before = /([A-Za-z][\w-]*(?: [A-Za-z][\w-]*)*) $/.exec(line.slice(0, at));
  return before && new RegExp(`^${found[1]}\\s*:`).test(line.slice(at)) ? `${before[1].split(/[,{]\s*/).pop()} ${found[1]}` : null;
}

/** The whole key of `Pays-Bas: value`, when a build error stopped at its hyphen (gx-small-multiples web, Qwen3.5-9B). */
function hyphenKey(e) {
  if (!e?.position || !/^Expected "\}" but found "-"$/.test(String(e.message ?? ""))) return null;
  const line = String(e.position.lineText ?? "");
  const word = /[\p{L}_$][\p{L}\d_$]*(?:-[\p{L}\d_$]+)+(?=\s*:)/gu;
  const at = e.position.column ? e.position.column - 1 : -1;
  for (const m of line.matchAll(word)) if (at < 0 || (m.index <= at && at <= m.index + m[0].length)) return m[0];
  return null;
}

/** The line before a declaration the parser stopped at, when it ends with "," (a statement closed like a field). */
function commaBefore(e) {
  if (!e?.position?.file || !/^Expected identifier but found "(const|let|var|function)"$/.test(String(e.message ?? ""))) return null;
  if (!existsSync(e.position.file)) return null;
  const lines = readFileSync(e.position.file, "utf8").split("\n");
  for (let i = e.position.line - 2; i >= 0; i--) {
    if (!lines[i].trim()) continue;
    return lines[i].trimEnd().endsWith(",") ? i + 1 : null;
  }
  return null;
}

/**
 * A nested template closed with its "}" and "`" swapped — `de plus}`}` for `de plus`}` — parses on until the next
 * backtick, lines later (gx-population-pyramid web, 12B, 2026-11-18: 40 turns on lines 34–35, the slip on line 31).
 * Tries the swap, and dropping the "}", on each "}`" up to the reported line; returns the first that parses.
 */
function swappedTemplateClose(e) {
  if (!e?.position?.file || !/^(Expected "\}" but found|Unexpected "?\}|Unterminated (string|template))/.test(String(e.message ?? ""))) return null;
  if (!existsSync(e.position.file) || !globalThis.Bun?.Transpiler) return null;
  const source = readFileSync(e.position.file, "utf8");
  const lines = source.split("\n");
  const parses = (text) => {
    try {
      new Bun.Transpiler({ loader: "js" }).transformSync(text);
      return true;
    } catch {
      return false;
    }
  };
  for (let i = 0; i < Math.min(e.position.line, lines.length); i++) {
    for (let at = lines[i].indexOf("}`"); at >= 0; at = lines[i].indexOf("}`", at + 1)) {
      const line = lines[i];
      const fixes = line[at + 2] === "}" ? [[3, "`}`"], [2, "`}"], [1, ""]] : [[2, "`}"], [1, ""]];
      for (const [cut, put] of fixes) {
        const fixed = line.slice(0, at) + put + line.slice(at + cut);
        if (!parses([...lines.slice(0, i), fixed, ...lines.slice(i + 1)].join("\n"))) continue;
        const from = line.slice(Math.max(0, at - 7), at + cut);
        const to = line.slice(Math.max(0, at - 7), at) + put;
        return `line ${i + 1} closes a nested template with "${from}" — the "}" and the backtick are swapped, so the string runs on to line ${e.position.line} — a value that works: "${to}" (edit_file "${from}" to "${to}" on line ${i + 1})`;
      }
    }
  }
  return null;
}

/**
 * A beat.mjs holding the beat twice: the line where its imports start again, and the lines to delete — the copy
 * without `export default` goes, else the first (gx-proportional-symbol web, 12B, 2026-11-13: a draft in lines 1–122,
 * a whole beat from 123, and six refusals listing "has already been declared" names).
 */
function secondCopy(e) {
  if (!e?.position?.file || !/has already been declared$/.test(String(e.message ?? ""))) return null;
  if (!existsSync(e.position.file)) return null;
  const lines = readFileSync(e.position.file, "utf8").replace(/\n$/, "").split("\n");
  const seen = new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith("import ")) continue;
    if (!seen.has(line)) {
      seen.add(line);
      continue;
    }
    const exports = (from, to) => lines.slice(from, to).some((l) => /^export default\b/.test(l.trim()));
    const keepFirst = exports(0, i) && !exports(i, lines.length);
    const drop = keepFirst ? `${i + 1}–${lines.length}` : `1–${i}`;
    return `beat.mjs holds two copies of the beat: the second starts at line ${i + 1}, where "${line}" comes again — a value that works: delete lines ${drop} (keep the copy with export default)`;
  }
  return null;
}

/**
 * beat.mjs's own `if (…) throw` comparing to a number the takeaway never states. gx-connected-scatter web (Qwen3.5-9B,
 * mvq17 and mvq18): the example's check() tests its own title's count (lost.length !== 5); copied under a takeaway that
 * states no count, the model's own error passed word for word and it guessed 1, 15, then 1 again.
 */
function numberNotInTakeaway(e) {
  const at = /(\/[^\s()]*\/beat\.mjs):(\d+)/.exec(String(e?.stack ?? ""));
  if (!at) return null;
  let text = "";
  try {
    text = readFileSync(at[1], "utf8").split("\n")[Number(at[2]) - 1] ?? "";
  } catch {
    return null;
  }
  const condition = /\bif\s*\((.*)\)\s*throw\b/.exec(text)?.[1];
  if (!condition) return null;
  const takeaway = front(dirname(at[1]))?.("takeaway");
  if (!takeaway) return null;
  const said = new Set((takeaway.match(/\d+(?:[.,]\d+)?/g) ?? []).map((d) => Number(d.replace(",", "."))));
  for (const w of takeaway.toLowerCase().match(/[a-zà-ÿ]+/g) ?? []) if (NUMBER_WORDS[w]) said.add(NUMBER_WORDS[w]);
  // Literals the condition compares to; 0 and tolerances under 1 test no figure of the takeaway.
  const literals = (condition.replace(/(["'`]).*?\1/g, "").match(/(?<![\w.])\d+(?:\.\d+)?(?![\w.])/g) ?? []).map(Number).filter((n) => n >= 1);
  const untold = literals.filter((n) => !said.has(n));
  if (!literals.length || untold.length !== literals.length) return null;
  return `check() threw: ${e.message}${beatLine(e)} — this test compares to ${untold.join(", ")}, and the takeaway never states ${untold.join(" or ")} (it says: "${takeaway}"). check() tests only what the takeaway says — delete this test from check(); the data's own figure is the first one in the message`;
}

/**
 * A field read on a null item of a list (sealed2-fr-europe-lowest run 11, Qwen3.5-9B, 2026-11-25: rows built by a .map
 * that returned null for aggregates, then rows.find((r) => r.key …) threw; given only the reading hint, it reread
 * data.json and rewrote the beat without the fix). Name the list, the .map that returns null, and the filter.
 */
function nullItem(e) {
  const msg = String(e?.message ?? "");
  const param =
    /^null is not an object \(evaluating '(\w+)\.\w+'\)/.exec(msg)?.[1] ??
    (/^Cannot read propert(?:y|ies) of null/.test(msg) ? "" : undefined);
  if (param === undefined) return null;
  const at = /(\/[^\s()]*\/beat\.mjs):(\d+)/.exec(String(e?.stack ?? ""));
  if (!at) return null;
  let lines = [];
  try {
    lines = readFileSync(at[1], "utf8").split("\n");
  } catch {
    return null;
  }
  const text = lines[Number(at[2]) - 1] ?? "";
  const call = new RegExp(`\\b(\\w+)\\.(?:find|findLast|filter|map|some|every|forEach|reduce|sort|flatMap)\\(\\(?\\s*${param || "\\w+"}\\b`).exec(text);
  if (!call) return null;
  const list = call[1];
  const start = lines.findIndex((l) => new RegExp(`^\\s*(?:const|let|var)\\s+${list}\\s*=`).test(l));
  let mapLine = -1;
  if (start >= 0) {
    let depth = 0;
    for (let i = start; i < lines.length; i++) {
      if (mapLine < 0 && /\.map\(/.test(lines[i])) mapLine = i;
      if (mapLine >= 0 && /\breturn\s+null\b/.test(lines[i])) {
        return `${msg}${beatLine(e)}: ${list} holds null — the .map on line ${mapLine + 1} returns null for the rows it skips, and line ${at[2]} reads a field of every item — a value that works: end that .map with .filter(Boolean) (const ${list} = ….map(…).filter(Boolean);), or filter the rows before the .map`;
      }
      depth += (lines[i].match(/[({[]/g) ?? []).length - (lines[i].match(/[)}\]]/g) ?? []).length;
      if (i > start && depth <= 0) break;
    }
  }
  return `${msg}${beatLine(e)}: ${list} holds null, and line ${at[2]} reads a field of every item — a value that works: drop the nulls where ${list} is built, with .filter(Boolean)`;
}

/**
 * A field read on a list item that prints "undefined" (gx-population-pyramid web, Qwen3.5-9B, mvq101: check() read
 * crossings[0]?.band where crossings holds band names, three times): quote what CONTRACT.md says the list holds.
 */
function undefinedField(e) {
  if (!/\bundefined\b/.test(String(e?.message ?? ""))) return null;
  const at = /(\/[^\s()]*\/beat\.mjs):(\d+)/.exec(String(e?.stack ?? ""));
  if (!at) return null;
  let text = "";
  let contract = "";
  try {
    text = readFileSync(at[1], "utf8").split("\n")[Number(at[2]) - 1] ?? "";
    contract = readFileSync(join(dirname(at[1]), "CONTRACT.md"), "utf8").replace(/\s+/g, " ");
  } catch {
    return null;
  }
  const read = /\b(\w+)\[\d+\]\??\.(\w+)/.exec(text);
  if (!read) return null;
  const [, list, field] = read;
  const said = new RegExp("`" + list + "` = ([^;|]+?)(?=;|\\||, `|$)").exec(contract)?.[1]?.trim();
  if (!said) return null;
  return `${e.message}${beatLine(e)}: ${list}[0].${field} is undefined — CONTRACT.md: \`${list}\` = ${said}. Read ${list}[0] in that shape (no .${field} unless the contract names it)`;
}

/**
 * A number method called on the readings object (gx-scatter scrolly, Gemma 12B, 2026-11-23: the example's times(x)
 * copied into a card with x replaced by r; "r.toFixed is not a function" alone, five rewrites never touched it). The
 * value that works is the reading CONTRACT.md names that the same line already uses.
 */
function numberMethodOnReadings(e) {
  const call = /^(\w+)\.(toFixed|toPrecision|toLocaleString)\b.*is not a function/.exec(String(e?.message ?? ""));
  const at = /(\/[^\s()]*\/beat\.mjs):(\d+)/.exec(String(e?.stack ?? ""));
  if (!call || !at) return null;
  const [, name, method] = call;
  let text = "";
  let contract = "";
  try {
    text = readFileSync(at[1], "utf8").split("\n")[Number(at[2]) - 1] ?? "";
    contract = readFileSync(join(dirname(at[1]), "CONTRACT.md"), "utf8");
  } catch {
    return null;
  }
  const esc = name.replace(/[$]/g, "\\$&");
  const named = new Set([...contract.matchAll(new RegExp("`" + esc + "\\.([\\w.]+)`", "g"))].map((m) => m[1]));
  if (!named.size) return null;
  const used = [...text.matchAll(new RegExp("(?<![\\w.$])" + esc + "\\.([\\w.]+)", "g"))].map((m) => m[1]).find((f) => named.has(f));
  const args = new RegExp(esc + "\\." + method + "\\(([^)]*)\\)").exec(text)?.[1] ?? "";
  const pick = used ?? [...named][0];
  return `${e.message}${beatLine(e)}: ${name} is the readings object (${[...named].slice(0, 8).map((f) => `${name}.${f}`).join(", ")}), not a number — call ${method} on one of its readings, every ${name} in that expression too — a value that works: ${name}.${pick}.${method}(${args})`;
}

/** " (beat.mjs line N: "<its text>")" from a runtime error's stack, or "". */
function beatLine(e) {
  const at = /(\/[^\s()]*\/beat\.mjs):(\d+)/.exec(String(e?.stack ?? ""));
  if (!at) return "";
  let text = "";
  try {
    text = readFileSync(at[1], "utf8").split("\n")[Number(at[2]) - 1]?.trim() ?? "";
  } catch {}
  return ` (beat.mjs line ${at[2]}${text ? `: "${text.slice(0, 100)}"` : ""})`;
}

/**
 * gx-small-multiples web (Qwen3.5-9B, 2026-11-16): codes from "code", rows filtered on "entity", every series empty;
 * "undefined is not an object (evaluating 'p.series[p.series.length - 1].value')" named neither the line nor that the
 * array was empty.
 */
function emptyRead(e) {
  if (!(e instanceof TypeError)) return null;
  const m = /^undefined is not an object \(evaluating '([\w$.]+)\[(?:0|([\w$.]+)\.length - 1)\]/.exec(String(e.message));
  if (!m || (m[2] && m[2] !== m[1])) return null;
  return `${m[1]} is empty for at least one item${beatLine(e)}: the rows that fill it matched nothing — a value that works: build it with series(table, { x, y, where: { <column>: value } }) from ./series.mjs, which names the value no row matches, or make the filter compare a column with values of that same column`;
}

/**
 * A lookup into a table beat.mjs writes out by hand that finds no entry: "undefined is not an object (evaluating
 * 'NAMES[code].name')". gx-small-multiples web (Qwen3.5-9B, 2026-11-16) keyed NAMES by code and read the "entity"
 * column; the bare TypeError, with no line and no key, came back twice unchanged. Names the line, the column the
 * table's keys come from, the values it leaves out, and a localized name column when data.json has one.
 */
function tableMiss(e) {
  if (!(e instanceof TypeError)) return null;
  const m = /^undefined is not an object \(evaluating '([A-Za-z_$][\w$]*)(?:\[[^\]]+\]|\.[\w$]+)\./.exec(String(e.message));
  const at = /(\/[^\s()]*\/beat\.mjs):(\d+)/.exec(String(e.stack ?? ""));
  if (!m || !at) return null;
  const [, file, line] = at;
  const name = m[1];
  let source, data;
  try {
    source = readFileSync(file, "utf8");
    data = JSON.parse(readFileSync(join(dirname(file), "data.json"), "utf8"));
  } catch {
    return null;
  }
  const block = new RegExp(`(?:const|let|var)\\s+${name.replace(/\$/g, "\\$")}\\s*=\\s*\\{([\\s\\S]*?)\\n\\s*\\};`).exec(source);
  if (!block) return null;
  const keys = [...block[1].matchAll(/^\s*(?:"([^"]+)"|'([^']+)'|([A-Za-z_$][\w$]*))\s*:/gm)].map((k) => k[1] ?? k[2] ?? k[3]);
  if (!keys.length) return null;
  const columns = (data.columns ?? []).map((c, i) => ({ name: c.name, values: [...new Set((data.rows ?? []).map((r) => String(r[i])))] }));
  const scored = columns.map((c) => ({ ...c, hit: keys.filter((k) => c.values.includes(k)).length })).sort((a, b) => b.hit - a.hit);
  const head = `${m[0].slice("undefined is not an object (evaluating '".length, -1)} finds no entry in ${name} (beat.mjs line ${line})`;
  const local = columns.find((c) => /_[a-z]{2}$/.test(c.name))?.name;
  const named = local ? `; or drop the table for the names: data.json already holds them in column "${local}"` : "";
  const key = scored[0];
  if (!key?.hit) return `${head}: none of ${name}'s keys (${keys.slice(0, 4).join(", ")}…) is a value of any data.json column — a value that works: key ${name} by the values of the column the line reads${named}`;
  const missing = key.values.filter((v) => !keys.includes(v));
  if (missing.length)
    return `${head}: ${name} is keyed by the values of column "${key.name}" and has no entry for ${missing.slice(0, 6).map((v) => `"${v}"`).join(", ")}${missing.length > 6 ? ` and ${missing.length - 6} more` : ""} — a value that works: add those entries${named}`;
  return `${head}: ${name} is keyed by the values of column "${key.name}" (${keys.slice(0, 3).join(", ")}…), and every one of them has an entry, so line ${line} looks it up with a value of another column — a value that works: look it up with the row's "${key.name}" value, e.g. r[table.columns.findIndex((c) => c.name === "${key.name}")]${named}`;
}

/**
 * A kit's "<field> must be a non-empty array" refusal, said with its usual cause: a filter in beat.mjs on a value
 * data.json does not hold. gx-pictogram-isotype video (Qwen3.5-9B, mvq42, 2026-11-17) filtered on `const YEAR =
 * 2023` where data.json holds only 2024; the bare refusal named neither. Names the constant, its line, and what the
 * column holds; without such a constant, what data.json's few-valued columns hold. Null when data.json is absent.
 */
export function emptyListHint(field, here) {
  let data, source;
  try {
    data = JSON.parse(readFileSync(join(here, "data.json"), "utf8"));
  } catch {
    return null;
  }
  try {
    source = readFileSync(join(here, "beat.mjs"), "utf8");
  } catch {
    source = "";
  }
  const names = (data.columns ?? []).map((c) => String(c?.name ?? c));
  const rows = Array.isArray(data.rows) ? data.rows : [];
  const held = names.map((_, i) => [...new Set(rows.map((r) => r?.[i]))]);
  const list = (vs) => (vs.length === 1 ? `only ${vs[0]}` : vs.slice(0, 6).join(", ") + (vs.length > 6 ? ", …" : ""));
  const few = names.map((n, i) => ({ n, vs: held[i] })).filter((c) => c.vs.length && c.vs.length <= 6);
  const lines = source.split("\n");
  for (const [k, text] of lines.entries()) {
    const m = /^\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*(-?\d+(?:\.\d+)?|"[^"]*"|'[^']*')\s*;?/.exec(text);
    if (!m) continue;
    const [, name, raw] = m;
    if (!new RegExp(`[=!]==?\\s*${name}\\b|\\b${name}\\s*[=!]==?`).test(source)) continue;
    const value = /^["']/.test(raw) ? raw.slice(1, -1) : Number(raw);
    if (held.some((vs) => vs.some((v) => String(v) === String(value)))) continue;
    const kind = typeof value;
    const col = few.find((c) => c.vs.every((v) => typeof v === kind) && (name.toLowerCase().includes(c.n.toLowerCase()) || c.n.toLowerCase().includes(name.toLowerCase()))) ?? few.find((c) => c.vs.every((v) => typeof v === kind));
    const instead = col ? ` — ${col.n} holds ${list(col.vs)}` : "";
    const works = col ? `${name} = ${JSON.stringify(col.vs.at(-1))}` : `${name} set to a value data.json holds`;
    return `${field} is empty: beat.mjs line ${k + 1} sets ${name} = ${raw} and filters on it, but no row of data.json holds ${raw}${instead} — a value that works: ${works}`;
  }
  const said = few.map((c) => `${c.n} holds ${list(c.vs)}`).join("; ");
  return `${field} is empty: the rows that fill it matched nothing in data.json (${rows.length} rows${said ? `; ${said}` : ""}) — a value that works: filter on values data.json holds`;
}

/**
 * A gesture refusal's fix said as the value that works: the set value, the added gesture, the fold (a card before
 * takes these words, then this gesture goes), or the gesture to drop. Empty when the message already says it.
 */
export function fixHint(error) {
  const { fix, message } = error ?? {};
  if (fix === undefined || fix === null || /a value that works/.test(String(message))) return "";
  if (Array.isArray(fix)) {
    const set = fix.find((f) => "set" in f)?.set;
    const drop = fix.find((f) => "remove" in f)?.remove;
    if (set) return ` — a value that works: gestures[${set.index}].${set.field} = ${JSON.stringify(set.value)}${drop !== undefined ? `, then drop gestures[${drop}]` : ""}`;
    return drop !== undefined ? ` (drop gestures[${drop}])` : "";
  }
  if ("remove" in fix) return " (drop that gesture)";
  const value = "set" in fix ? fix.set.value : "add" in fix ? fix.add.gesture : undefined;
  return value !== undefined ? ` — a value that works: ${JSON.stringify(value)}` : "";
}

/**
 * The four raw runtime errors a beat throws most, as a step (plan U10, KTD5): the student saw "Maximum call stack size
 * exceeded." alone (sealed5-cc-oceanie, Qwen3.5-9B, 2026-11-30), with no line and nothing to do.
 */
function rawRuntime(e) {
  const message = String(e?.message ?? "");
  const stack = String(e?.stack ?? "");
  const file = /(\/[^\s()]*\/beat\.mjs):\d+/.exec(stack)?.[1];
  if (e instanceof RangeError && /call stack/i.test(message)) {
    // The line a recursion repeats is the one on the stack most often.
    const seen = {};
    for (const m of stack.matchAll(/\/beat\.mjs:(\d+)/g)) seen[m[1]] = (seen[m[1]] ?? 0) + 1;
    const line = Object.entries(seen).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!line)
      return `no line of beat.mjs is on the stack, yet a function calls itself with no end (${message.replace(/\.$/, "")}): something beat.mjs hands the kit reads itself — a value that works: check each field and getter of export default, and make none of them return the beat or call itself`;
    return `beat.mjs line ${line}${lineText(file, line)}: a function calls itself with no end (${message.replace(/\.$/, "")}) — a value that works: compute its result from its arguments without calling itself again`;
  }
  if (!(e instanceof TypeError)) return null;
  if (/^Reduce of empty array/.test(message)) {
    const columns = dataColumns(file);
    return `${whereIn(e)}: .reduce() runs over an empty list (${message}) — the filter that builds it kept no row of data.json. Fix that filter: compare each name and value it tests with data.json's columns${columns ? ` (${columns})` : ""} and the values they hold`;
  }
  const field = /^Cannot read propert(?:y|ies) of (?:undefined|null) \(reading '([^']+)'\)/.exec(message)?.[1] ?? /^(?:undefined|null) is not an object \(evaluating '[^']*?\.([\w$]+)'\)/.exec(message)?.[1];
  if (field)
    return `${whereIn(e)}: the value before .${field} is undefined (${message}) — a lookup (find, an index, a table by key) matched nothing. Check that lookup: the name or key it searches must be one data.json holds${dataColumns(file) ? ` (columns: ${dataColumns(file)})` : ""}`;
  const called = /^([\w$.]+) is not a function/.exec(message)?.[1];
  if (called)
    return `${whereIn(e)}: ${called} is called but is not a function (${message.split(". (In")[0]}) — call only a function beat.mjs defines or imports, or one CONTRACT.md names; a field that holds a value is read without ( )`;
  return null;
}

/** "beat.mjs line N" from the stack, else "beat.mjs". */
function whereIn(e) {
  const line = /\/beat\.mjs:(\d+)/.exec(String(e?.stack ?? ""))?.[1];
  const file = /(\/[^\s()]*\/beat\.mjs):\d+/.exec(String(e?.stack ?? ""))?.[1];
  return line ? `beat.mjs line ${line}${lineText(file, line)}` : "beat.mjs";
}

function lineText(file, line) {
  try {
    const text = readFileSync(file, "utf8").split("\n")[Number(line) - 1]?.trim();
    return text ? ` ("${text.slice(0, 100)}")` : "";
  } catch {
    return "";
  }
}

/** data.json's column names next to a beat.mjs, quoted, or "". */
function dataColumns(file) {
  try {
    return JSON.parse(readFileSync(join(dirname(file), "data.json"), "utf8")).columns.map((c) => `"${c.name}"`).join(", ");
  } catch {
    return "";
  }
}

/** The one name beat.mjs declares within two edits of `name`, or undefined. */
function misspelled(name, file) {
  let src;
  try {
    src = readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
  const declared = new Set([...src.matchAll(/\b(?:const|let|var|function)\s+(\w+)/g)].map((m) => m[1]));
  for (const m of src.matchAll(/\b(?:const|let|var)\s*[[{]([^\]}=]*)[\]}]\s*=/g)) for (const n of m[1].split(",")) if (/^\s*\w+\s*$/.test(n)) declared.add(n.trim());
  const edits = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  // A short name allows one edit: "unit" is two from "ent" (sealed6-gr-summer-maxima, Qwen3.5-9B, 2026-12-09).
  const most = name.length <= 6 ? 1 : 2;
  const close = [...declared].filter((d) => d !== name && edits(d, name) <= most);
  return close.length === 1 ? close[0] : undefined;
}

// Bun hands a build error's lineText decoded as latin-1 and its column in bytes: a Greek line reached the model as
// "ÏÎ·Î½ Î±ÏÏÎ®" (sealed6-gr-debt-change, gemma-4-12b, 2026-12-09). The line is read back from the file as UTF-8, and
// the column counted in characters.
function utf8Position(e) {
  const p = e?.position;
  if (!p || typeof p.lineText !== "string" || !/[\u0080-\u00ff]/.test(p.lineText)) return;
  let line;
  try {
    line = typeof p.file === "string" ? readFileSync(p.file, "utf8").split("\n")[p.line - 1] : undefined;
  } catch {
    line = undefined;
  }
  if (line === undefined) {
    if ([...p.lineText].some((c) => c.charCodeAt(0) > 0xff)) return;
    line = Buffer.from(p.lineText, "latin1").toString("utf8");
  }
  const bytes = Buffer.from(line, "utf8");
  if (Number.isInteger(p.column) && p.column > 0) p.column = bytes.subarray(0, p.column - 1).toString("utf8").length + 1;
  p.lineText = line;
}

export function errorText(error) {
  const one = (e) => {
    utf8Position(e);
    // A gesture refusal carries its fix: outside repair mode it is the only way the student sees the value that works
    // (gx-cartogram scrolly, Qwen3.5-9B, 2026-11-23: a fold refusal reached it with no card to write).
    if (e?.fix !== undefined && typeof e?.field === "string") return `${e.message}${fixHint(e)}`;
    // The video credit's only refusal (chart-video shots.mjs sourceCreditFor) names no field: the field is source.
    const credit = /^no form wraps into (\d+) lines? of ([\d.]+)px in .+? ([\d.]+)px$/.exec(String(e?.message ?? ""));
    if (credit) {
      const [, n, px, size] = credit;
      const chars = Math.floor(Number(px) / (Number(size) * 0.55));
      return `source: no form of the credit fits ${n} line${n === "1" ? "" : "s"} of ${Math.round(Number(px))}px — a value that works: add a shorter form as the last item of source, about ${chars} characters or fewer, e.g. ["<the full credit>", "<publisher, dataset, date>"]`;
    }
    // A bare name that is only a field of the beat (gx-bullet scrolly, Qwen3.5-9B, 2026-11-13: format: (v) => … as a
    // field, then format(…) inside a card) came back as "format is not defined", with no line and no fix.
    const bare = e instanceof ReferenceError && /^(\w+) is not defined$/.exec(String(e.message));
    if (bare) {
      const line = /\/beat\.mjs:(\d+)/.exec(String(e.stack ?? ""))?.[1];
      const name = bare[1];
      // A name one or two letters off one beat.mjs defines is a misspelling: REFUGUEES for REFUGEES drew "define
      // REFUGUEES", and four rewrites misspelled it again (sealed6-syria-refugees-flow, 12B, 2026-12-06).
      const file = /(\/[^\s():]*\/beat\.mjs):\d+/.exec(String(e.stack ?? ""))?.[1];
      const near = file && name.length >= 4 ? misspelled(name, file) : undefined;
      // `unit: unit,` with no variable unit: the field names itself where its value belongs (sealed6-gr-summer-maxima,
      // Qwen3.5-9B, 2026-12-09, told "write ent" three times running).
      let selfField = false;
      try {
        selfField = !!file && line !== undefined && new RegExp(`(^|[{,\\s])${name}\\s*:\\s*${name}\\s*(,|}|$)`).test(readFileSync(file, "utf8").split("\n")[Number(line) - 1] ?? "");
      } catch {}
      if (selfField && !near)
        return `beat.mjs line ${line}: ${name}: ${name} — ${name} is a field of the beat, and no variable called ${name} exists: write the field's value there, e.g. ${name}: "<its text>" (or define const ${name} = … above)`;
      if (near) return `${line ? `beat.mjs line ${line}: ` : ""}${name} is not defined — beat.mjs defines ${near}: line ${line ?? "?"} misspells it as ${name} — write ${near}`.replace(/: line \? misspells/, ": a call misspells");
      return `${line ? `beat.mjs line ${line}: ` : ""}${name} is not defined — a function in beat.mjs calls ${name} by its bare name, but nothing defines it there — a field of the beat is not a variable — a value that works: const ${name} = … above export default, then give the field as ${name}, (shorthand)`;
    }
    const emptyList = /^beat\.mjs: (\w+) must be a non-empty array/.exec(String(e?.message ?? ""));
    if (emptyList && process.argv[1]) {
      const hint = emptyListHint(emptyList[1], dirname(process.argv[1]));
      if (hint) return hint;
    }
    // A translated runtime error leads with where it broke: led by the raw message, it read as the raw error itself.
    // The line goes first, once: a translation that names it mid-sentence has that mention moved to the lead.
    const lead = (t) => {
      if (!t.startsWith(String(e?.message)) || !/\/beat\.mjs:\d+/.test(String(e?.stack))) return t;
      const rest = t.replace(/ \(beat\.mjs line \d+(?:: "(?:[^"\\]|\\.)*")?\)/, "");
      return /beat\.mjs line \d+/.test(rest) ? t : `${whereIn(e)} broke — ${rest}`;
    };
    const readings = numberMethodOnReadings(e);
    if (readings) return lead(readings);
    const nulled = nullItem(e);
    if (nulled) return lead(nulled);
    const shape = undefinedField(e);
    if (shape) return lead(shape);
    const miss = tableMiss(e);
    if (miss) return lead(miss);
    const empty = emptyRead(e);
    if (empty) return lead(empty);
    const raw = rawRuntime(e);
    if (raw) return raw;
    const untold = numberNotInTakeaway(e);
    if (untold) return untold;
    const where = e?.position ? ` (line ${e.position.line}: ${String(e.position.lineText ?? "").trim()})` : "";
    // A line holding only a quote opens a string nothing closes (gx-bullet web, 12B, 2026-11-13: a lone backtick after
    // the closing "};"); "Unterminated string literal (line 125: `)" sent the 12B editing template strings elsewhere.
    const lone = e?.position && /^\s*([`'"])[\s,;]*$/.exec(String(e.position.lineText ?? ""));
    if (lone)
      return `${e.message}${where}: line ${e.position.line} holds only a stray ${lone[1]} that opens a string nothing closes — a value that works: delete line ${e.position.line} (edit_file its "${String(e.position.lineText).trim()}" line, with the line before it, to that line alone)`;
    // The same stray quote on the closing line itself: "};`," (gx-proportional-symbol web, 12B, 2026-11-14).
    const tail = e?.position && /^\s*(\}\s*;?)\s*([`'"])[\s,;]*$/.exec(String(e.position.lineText ?? ""));
    if (tail)
      return `${e.message}${where}: line ${e.position.line} closes the beat, then a stray ${tail[2]} opens a string nothing closes — a value that works: line ${e.position.line} reads "${tail[1].replace(/\s+/g, "")}" alone (edit_file "${String(e.position.lineText).trim()}" to "${tail[1].replace(/\s+/g, "")}")`;
    // gx-proportional-symbol web (Qwen3.5-9B, q8, 2026-11-13): "…centrales.`," closed a top-level statement, and the
    // refusal quoted only the next declaration's line; six edits there, never on the comma.
    const comma = commaBefore(e);
    if (comma)
      return `${e.message}${where}: line ${comma} ends with "," but closes a statement, not a field — a value that works: end line ${comma} with ";"`;
    const copy = secondCopy(e);
    if (copy) return copy;
    const hyphen = hyphenKey(e);
    if (hyphen)
      return `${hyphen}: ... (line ${e.position.line}) is a key with a hyphen, written without quotes — a value that works: "${hyphen}": (quote the key; quote every hyphenated key of that object)`;
    const key = spacedKey(e);
    if (key)
      return `${key}: ... (line ${e.position.line}) is a key with a space, written without quotes — a value that works: "${key}": (quote the key)`;
    // gx-sankey scrolly (Qwen3.5-9B, 2026-11-16): `${share * 100.toFixed(1)}` — a number literal's dot is its decimal
    // point, so ".toFixed" cannot follow it. "Syntax Error (line 90: …)" alone sent Qwen to line 9 for two no-op edits.
    const text = String(e?.position?.lineText ?? "");
    const column = e?.position?.column;
    const at = column ? `, at column ${column}: "${text.slice(Math.max(0, column - 1), column + 29).trim()}"` : "";
    const numberMethod = /(\d+)\.([A-Za-z_$]\w*)\(/.exec(text);
    if (numberMethod)
      return `${e.message}${where}${at}: "${numberMethod[1]}.${numberMethod[2]}" reads the dot as ${numberMethod[1]}'s decimal point — a value that works: wrap the whole expression in parentheses, e.g. (… * ${numberMethod[1]}).${numberMethod[2]}(1) or (${numberMethod[1]}).${numberMethod[2]}(…)`;
    return `${e?.message ?? String(e)}${where}${at}${where || at ? "" : beatLine(e)}`;
  };
  // One build error comes alone, carrying its own position; several come grouped. An unquoted key with a space
  // (gx-proportional-symbol web, Qwen3.5-9B, 2026-11-13: `San Marino: "Saint-Marin"`) breaks the parse once and
  // cascades into "Expected ;" errors that point at nothing: only its own error is named.
  const swapped = swappedTemplateClose(error?.errors?.[0] ?? error);
  if (swapped) return `${error?.message ?? ""} — ${swapped}`;
  if (!error?.errors?.length) return one(error);
  const first = error.errors.find((e) => spacedKey(e) || commaBefore(e) || secondCopy(e));
  return [error.message, ...(first ? [first] : error.errors).map(one)].join(" — ");
}

/**
 * No drawn row is an aggregate. OWID-style tables carry regions and the world beside countries, told apart by a
 * three-letter code column ("CHN"; "" or "OWID_WRL" for an aggregate). A 12B video ranked "Africa (GCP)" among the
 * next five emitters. Applies only when such a code column exists.
 */
/**
 * A bar ranks one value per category: a place named for two years ("France (1980)", "France (2024)") ranks the years
 * mixed in one column (AF, Qwen sealed3 france-etats-unis, 2026-11-27: Kuwait 2024, Cyprus 1980, France 2024…).
 */
export function assertOnePeriodPerName(names) {
  const years = new Map();
  for (const name of names) {
    const m = String(name).match(/^(.*?)[\s,(–-]*\b(1[89]\d\d|20\d\d)\)?\s*$/);
    if (!m || !m[1].trim()) continue;
    const place = m[1].trim();
    years.set(place, [...(years.get(place) ?? []), m[2]]);
  }
  const twice = [...years].filter(([, ys]) => new Set(ys).size > 1);
  // A before and after of two places (France and the United States, 1980 and 2024) is one comparison; the years mix
  // into a ranking when more places are doubled, or when other places stand beside them once.
  const once = names.filter((n) => !twice.some(([place]) => String(n).startsWith(place)));
  if (!twice.length || (twice.length <= 2 && !once.length)) return;
  const [place, ys] = twice[0];
  const [first, last] = [...new Set(ys)].sort().filter((_, i, a) => i === 0 || i === a.length - 1);
  throw new Error(
    `the rows name ${place} for ${first} and ${last}${twice.length > 1 ? ` (and ${twice.length - 1} other place(s) the same way)` : ""}: a bar ranks one value per category, so both years would rank mixed in one column. In beat.mjs keep the rows of one year — filter them to ${last} — name each row by its place alone, and give ${first} as a note on the place the takeaway names (e.g. "${first}: <value>")`,
  );
}

// A residual is the part of a whole no country holds — Comtrade's "Areas, nes", "Bunkers", "Special Categories" — not an
// aggregate of countries: a donut of Poland's exports, whose total counts them, was refused for drawing them by this
// guard and for leaving them out by the parts guard (sealed6-pl-exports-partners, 12B, 2026-12-06).
export const RESIDUAL = /(?<![\p{L}])(?:nes|n\.e\.s\.?|not elsewhere specified|unspecified|unallocated|unknown|bunkers|special categories|free zones|confidential)(?![\p{L}])/iu;

export function assertNoAggregates(names, here) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath)) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = table.columns ?? [];
  assertPageLanguageNames(names, table, front(here)?.("language"), here);
  // OWID codes Kosovo OWID_KOS: a country with no ISO code, not an aggregate.
  const iso = (v) => /^([A-Z]{3}|OWID_KOS)$/.test(String(v ?? ""));
  const code = columns.findIndex((_, c) => table.rows.filter((r) => iso(r[c])).length >= table.rows.length * 0.6);
  if (code < 0) return;
  assertNamesNotCodes(names, table, code, front(here)?.("language"));
  // An aggregate the storyboard names is the story's subject, not a stray region (real-gwis: "Africa accounts for two
  // thirds of the world's wildfires" — refused, the 12B rebuilt the continents from a country list it made up).
  const field = front(here);
  const told = ["takeaway", "subject", "comparison"].map((k) => field?.(k) ?? "").join(" ").toLowerCase();
  const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const named = (name) => new RegExp(`(?<![\\p{L}])${escape(String(name).toLowerCase())}(?![\\p{L}])`, "u").test(told);
  const rowOf = (name) => table.rows.find((r) => r.some((cell) => cell === name));
  // A plate of aggregates only (every continent stacked, real-gwis: the journalist asked for "the other five
  // continents in the same stack") mixes no region among countries: the refusal is for the mix.
  if (!names.some((name) => rowOf(name) && iso(rowOf(name)[code]))) return;
  const aggregates = names.filter((name) => {
    const row = rowOf(name);
    return row && !iso(row[code]) && !named(name) && !RESIDUAL.test(String(name));
  });
  // The aggregates the story names are drawn as data.json holds them: never rebuilt from a country list.
  const namedRows = [...new Set(table.rows.filter((r) => !iso(r[code])).map((r) => r.find((cell) => typeof cell === "string" && cell !== r[code])).filter((n) => n && named(n)))];
  const namedHint = namedRows.length ? `, or take the aggregates the storyboard names (${namedRows.map((n) => `"${n}"`).join(", ")}) as data.json holds them, never summed from a country list you wrote` : "";
  if (aggregates.length)
    throw new Error(
      `${aggregates.map((a) => `"${a}"`).join(", ")} ${aggregates.length > 1 ? "are aggregates" : "is an aggregate"} in data.json (its ${columns[code].name} is not a country code): build rows only from rows whose ${columns[code].name} is three capital letters, like "${table.rows.find((r) => iso(r[code]))[code]}"${namedHint}`,
    );
}

/**
 * Every aggregate the storyboard's subject or comparison names is drawn, as data.json holds it. Told to keep "Africa",
 * "Asia" and "World", Qwen3.5-9B filtered on codes it guessed and drew two of the three under an eyebrow naming all
 * three (sealed2-fr-world-halved, 2026-11-26). The takeaway alone does not ask for one: "the world's lowest" is no
 * request for a World line. Applies only when a code column tells countries from aggregates.
 */
export function assertNamedAggregatesDrawn(names, here) {
  const dataPath = join(here, "data.json");
  const field = front(here);
  if (!existsSync(dataPath) || !field) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = table.columns ?? [];
  const rows = table.rows ?? [];
  const iso = (v) => /^([A-Z]{3}|OWID_KOS)$/.test(String(v ?? ""));
  const code = columns.findIndex((_, c) => rows.filter((r) => iso(r[c])).length >= rows.length * 0.6);
  if (code < 0) return;
  const name = columns.findIndex((c, i) => i !== code && c.type !== "number");
  if (name < 0) return;
  const told = ["subject", "comparison"].map((k) => field(k) ?? "").join(" ").toLowerCase();
  const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const aggregates = [...new Set(rows.filter((r) => !iso(r[code]) && r[name]).map((r) => String(r[name])))];
  const named = aggregates.filter((a) => new RegExp(`(?<![\\p{L}])${escape(a.toLowerCase())}(?![\\p{L}])`, "u").test(told));
  const missing = named.filter((a) => !names.includes(a));
  if (missing.length)
    throw new Error(
      `points: the storyboard names ${missing.map((a) => `"${a}"`).join(", ")}, and data.json holds ${missing.length > 1 ? "their rows" : "its rows"}, but points draw no such series: keep them with .filter((row) => /^([A-Z]{3}|OWID_KOS)$/.test(row[table.columns.findIndex((c) => c.name === "${columns[code].name}")]) || ${JSON.stringify(named)}.includes(row[table.columns.findIndex((c) => c.name === "${columns[name].name}")])), each drawn as data.json holds it`,
    );
}

/**
 * A printed name is the one a reader knows, never the code beside it: a beat built { name: code } and the page printed
 * FRA, SWE, DEU over the plot and "FRA stands alone" in a card (gx-connected-scatter scrolly, Qwen3.5-9B,
 * 2026-11-17). Refused only when data.json holds a name for that row; a table of codes alone prints its codes.
 */
function assertNamesNotCodes(names, table, code, language) {
  const columns = table.columns ?? [];
  const isCode = (v) => /^([A-Z]{3}|OWID_[A-Z]+)$/.test(String(v ?? ""));
  const source = columns.findIndex(
    (c, i) => i !== code && !/_[a-z]{2}$/.test(c.name) && table.rows.filter((r) => typeof r[i] === "string" && r[i] && !isCode(r[i])).length >= table.rows.length * 0.6,
  );
  if (source < 0) return;
  const lang = String(language ?? "").toLowerCase().slice(0, 2);
  const local = lang && lang !== "en" ? columns.findIndex((c) => c.name === `${columns[source].name}_${lang}`) : -1;
  const shown = local >= 0 ? local : source;
  const nameOf = new Map(table.rows.filter((r) => r[code] && r[shown]).map((r) => [r[code], r[shown]]));
  const coded = [...new Set(names)].filter((n) => nameOf.has(n) && nameOf.get(n) !== n);
  if (!coded.length) return;
  const q = JSON.stringify;
  throw new Error(
    `${coded.slice(0, 3).map(q).join(", ")}${coded.length > 3 ? ` and ${coded.length - 3} more` : ""} ${coded.length > 1 ? "are" : "is"} data.json's ${columns[code].name} column, a code no reader knows: print the name data.json holds in ${columns[shown].name} — a value that works: ${coded
      .slice(0, 3)
      .map((n) => `${q(n)} → ${q(nameOf.get(n))}`)
      .join(", ")} (read it from data.json: the row's ${columns[shown].name}, never a table typed in beat.mjs)`,
  );
}

/**
 * A drawn name is in the page's language when data.json carries it: the analyst adds `<column>_<lang>` on a
 * non-English story (H1), and a beat that read the source column printed "Saudi Arabia" on a French page
 * (gx-beeswarm static, Qwen3.5-9B, 2026-11-16). Called from assertNoAggregates, where every family checks its names.
 */
function assertPageLanguageNames(names, table, language, here) {
  const lang = String(language ?? "").toLowerCase().slice(0, 2);
  if (!lang || lang === "en") return;
  const columns = table.columns ?? [];
  const fold = (v) => String(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  for (const [t, column] of columns.entries()) {
    const s = columns.findIndex((c) => c.name === `${column.name}_${lang}`);
    if (s < 0) continue;
    const local = new Map(table.rows.filter((r) => r[t] != null && r[s] && fold(r[t]) !== fold(r[s])).map((r) => [r[t], r[s]]));
    const english = [...new Set(names)].filter((n) => local.has(n));
    if (!english.length) continue;
    const q = JSON.stringify;
    throw new Error(
      `${english.slice(0, 3).map(q).join(", ")}${english.length > 3 ? ` and ${english.length - 3} more` : ""} ${english.length > 1 ? "are" : "is"} data.json's ${column.name}, the source's spelling; this ${lang} page prints its ${columns[s].name} — a value that works: read names from col(${q(columns[s].name)}), which gives ${q(english[0])} → ${q(local.get(english[0]))}${sourceLines(here, column.name, columns[s].name, local)}`,
    );
  }
}

/**
 * The beat.mjs lines a page-language refusal is about. gx-bump-ranking-over-time web (Qwen3.5-9B, mvq111): told the
 * column, the beat came back unchanged twice — it also typed "India" to find its series. Name each line to change.
 */
function sourceLines(here, source, translated, local) {
  const path = here ? join(here, "beat.mjs") : "";
  if (!path || !existsSync(path)) return "";
  const q = JSON.stringify;
  const fixes = [];
  readFileSync(path, "utf8").split("\n").forEach((line, i) => {
    if (line.includes(`col(${q(source)})`)) fixes.push(`line ${i + 1}: col(${q(source)}) → col(${q(translated)})`);
    for (const [name, fr] of local) if (line.includes(q(String(name)))) fixes.push(`line ${i + 1}: ${q(String(name))} → ${q(fr)}`);
  });
  return fixes.length ? `. In beat.mjs, ${fixes.slice(0, 6).join("; ")}` : "";
}

/** How data.json is laid out and how to read it, in this beat's own column names. */
export function readingHint(here) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath)) return "";
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = (table.columns ?? []).map((c) => c.name);
  const source = table.columns?.find((c) => c.type === "text")?.name ?? columns[0];
  // The analyst adds <column>_<lang> beside place names for a page in another language; the page prints that column.
  const name = columns.find((c) => new RegExp(`^${source}_[a-z]{2}$`).test(c)) ?? source;
  // The year is a number too, and drawing it as the value is the reading the hint exists to prevent (sealed2-fr-europe-
  // lowest run 10, Qwen3.5-9B, 2026-11-25).
  const numeric = (table.columns ?? []).filter((c) => c.type === "number").map((c) => c.name);
  const time = numeric.find((c) => /^(year|years|date|period|time|annee|année|jahr|ano|año)$/i.test(c));
  const value = numeric.find((c) => c !== time) ?? numeric[0] ?? columns[1];
  const years = time ? (table.rows ?? []).map((r) => Number(r[columns.indexOf(time)])).filter(Number.isFinite) : [];
  const latest = years.length ? Math.max(...years) : undefined;
  const keep = latest === undefined ? "" : `.filter((r) => r[col("${time}")] === ${latest})`;
  return (
    `data.json is { columns: [{ name, type }], rows: [[…]] }: its columns are ${columns.map((c) => `"${c}"`).join(", ")} and each row is an array in that order, e.g. ${JSON.stringify(table.rows?.[0])}. ` +
    `Read it: import { readFileSync } from "node:fs"; import { join } from "node:path"; const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8")); const col = (n) => data.columns.findIndex((c) => c.name === n); ` +
    `const rows = data.rows${keep}.map((r) => ({ name: r[col("${name}")], value: Number(r[col("${value}")]) })).sort((a, b) => b.value - a.value);` +
    (keep ? ` Keep the year the takeaway names; ${latest} is the latest in data.json.` : "")
  );
}

/**
 * The beat, imported for a gesture kit. A 12B beat read data.json as an array of objects ("data.find(...).value"
 * on undefined), failed three renders, then typed the six rows and a check() that compared constants with
 * themselves: a beat that never reads data.json cannot be contradicted by it. So a beat that throws while
 * loading is answered with data.json's real shape, and one that does not read data.json is refused.
 */
/**
 * The beat's check, derived by code from the recorded claim and data.json (the model no longer writes check(): an
 * inverted condition was a recurring 12B failure). A maximum, minimum or comparison the journalist recorded is decided
 * on claimColumn at the latest time the rows share; "none" and "total" leave the title to the figure guards and the
 * gesture core.
 */
export function claimCheck(here) {
  const f = front(here);
  const shape = String(f?.("claimShape") ?? "").trim().toLowerCase();
  const file = join(here, "data.json");
  if (!["maximum", "minimum", "comparison"].includes(shape) || !existsSync(file)) return Object.assign(() => {}, { byKit: true });
  const { columns = [], rows = [] } = JSON.parse(readFileSync(file, "utf8"));
  const fold = (v) => String(v ?? "").trim().toLowerCase();
  const at = (name) => columns.findIndex((c) => fold(c.name) === fold(name));
  const col = at(f("claimColumn"));
  const entity = f("claimEntity");
  const versus = f("claimVersus");
  const named = columns.findIndex((c, i) => i !== col && rows.some((r) => fold(r[i]) === fold(entity)));
  if (col < 0 || named < 0) return Object.assign(() => {}, { byKit: true });
  const time = columns.findIndex(
    (c, i) => i !== col && (/^(year|ann[ée]e|jahr|rok|ano|año|anno|date|t|time|period|month|mois|monat|mes|quarter|week|day)$/i.test(c.name) || c.type === "date"),
  );
  /** THE REGION THE TAKEAWAY NAMES IS THE CHECK'S SCOPE, as it was the storyboard's (`regions.mjs`, carried from the
   *  storyboard skill): "the lowest in Europe" is decided over Europe's rows, read by their ISO3 code. Against the
   *  whole world Macao's 0.662 refused Ukraine's 0.977 three times (sealed2-fr-europe-lowest, 2026-11-25). */
  const region = regionScopeIn(f("takeaway"));
  const iso3 = region?.members ? iso3ColumnOf(columns, rows.map((r) => Object.fromEntries(columns.map((c, i) => [c.name, r[i]])))) : null;
  const iso3At = iso3 ? columns.indexOf(iso3) : -1;
  const within = iso3At < 0 ? () => true : (r) => region.members.has(String(r[iso3At] ?? "").trim());
  const among = iso3At < 0 ? "" : ` among ${region.name}'s rows`;
  // A time is a year (2024) or an ISO date's prefix ("2020-04"); both sort as text once a year has four digits.
  const timeOf = (r) => String(r[time] ?? "").trim();
  return Object.assign(() => {
    const times = time < 0 ? [null] : [...new Set(rows.filter((r) => fold(r[named]) === fold(entity)).map(timeOf))].sort().reverse();
    // The time the takeaway names is the claim's time ("30.5 per cent in April 2020, the highest of any state"): a
    // monthly table decided at its latest month refused it (sealed5-us-nevada-spike, Qwen3.5-9B, 2026-11-30). With
    // several named, the claim holds at one of them; with none, at the latest time.
    const named_ = times.filter((t) => t !== null && namesTime(f("takeaway"), t));
    // A month or a year named over finer rows (a station's daily readings) is the whole period, not the file's last day
    // (sealed6-gr-summer-maxima, Qwen3.5-9B, 2026-12-11: the summer of 2024 decided on 2025-08-24).
    const periods = (n) => [...new Set(times.filter((t) => t !== null && /^\d{4}-\d{2}/.test(t) && t.length > n).map((t) => t.slice(0, n)))].filter((t) => namesTime(f("takeaway"), t));
    const months = periods(7);
    const spans = months.length ? months : periods(4);
    if (spans.length && !named_.some((t) => t.length === spans[0].length)) return decideOver(spans);
    const candidates = named_.length ? named_ : [times[0]];
    let failure;
    for (const now of candidates) {
      try {
        return decide(now);
      } catch (e) {
        failure ??= e;
      }
    }
    throw failure;
  }, { byKit: true });
  /** A maximum or minimum over a period: refused when the name leads by neither its extreme, its median nor its mean
   *  reading. The record does not say which one the journalist meant; their figures are the title guards' to check. */
  function decideOver(spans) {
    if (shape === "comparison") return;
    const stats = [(xs) => (shape === "maximum" ? xs.at(-1) : xs[0]), (xs) => (xs[(xs.length - 1) >> 1] + xs[xs.length >> 1]) / 2, (xs) => xs.reduce((a, b) => a + b, 0) / xs.length];
    let failure;
    for (const span of spans) {
      const groups = new Map();
      for (const r of rows) {
        if (!within(r) || !timeOf(r).startsWith(span) || r[col] === null || r[col] === "" || !Number.isFinite(Number(r[col]))) continue;
        const name = fold(r[named]);
        groups.set(name, [...(groups.get(name) ?? []), Number(r[col])]);
      }
      for (const xs of groups.values()) xs.sort((a, b) => a - b);
      const mine = groups.get(fold(entity));
      if (!mine) { failure ??= new Error(`the data no longer holds ${entity}'s ${columns[col].name} in ${span}${among}`); continue; }
      const others = [...groups].filter(([name]) => name !== fold(entity)).map(([, xs]) => xs);
      const leads = (stat) => others.every((xs) => (shape === "maximum" ? stat(mine) >= stat(xs) : stat(mine) <= stat(xs)));
      if (stats.some(leads)) return;
      const best = others.map(stats[0]);
      failure ??= new Error(`the data no longer makes ${entity} the ${shape === "maximum" ? "highest" : "lowest"} ${columns[col].name} in ${span}${among} (${stats[0](mine)} against ${shape === "maximum" ? Math.max(...best) : Math.min(...best)})`);
    }
    throw failure;
  }
  function decide(now) {
    const live = rows.filter((r) => within(r) && (time < 0 || timeOf(r) === now) && Number.isFinite(Number(r[col])) && r[col] !== null && r[col] !== "");
    const valueOf = (name) => live.find((r) => fold(r[named]) === fold(name))?.[col];
    const mine = Number(valueOf(entity));
    const when = `${now === null ? "" : ` in ${now}`}${among}`;
    if (!Number.isFinite(mine)) throw new Error(`the data no longer holds ${entity}'s ${columns[col].name}${when}`);
    const others = live.filter((r) => fold(r[named]) !== fold(entity)).map((r) => Number(r[col]));
    if (shape === "maximum" && others.some((v) => v > mine)) throw new Error(`the data no longer makes ${entity} the highest ${columns[col].name}${when} (${mine} against ${Math.max(...others)})`);
    if (shape === "minimum" && others.some((v) => v < mine)) throw new Error(`the data no longer makes ${entity} the lowest ${columns[col].name}${when} (${mine} against ${Math.min(...others)})`);
    if (shape === "comparison" && versus) {
      const theirs = Number(valueOf(versus));
      const less = /^less/i.test(String(f("claimDirection") ?? ""));
      if (Number.isFinite(theirs) && (less ? !(mine < theirs) : !(mine > theirs)))
        throw new Error(`the data no longer puts ${entity} ${less ? "below" : "above"} ${versus} on ${columns[col].name}${when} (${mine} against ${theirs})`);
    }
  }
}

const MONTHS = [
  ["january", "janvier", "enero", "janeiro", "januar", "jan"],
  ["february", "février", "fevrier", "febrero", "fevereiro", "februar", "feb", "fév", "fev"],
  ["march", "mars", "marzo", "março", "marco", "märz", "maerz", "mar"],
  ["april", "avril", "abril", "apr", "avr"],
  ["may", "mai", "mayo", "maio"],
  ["june", "juin", "junio", "junho", "juni", "jun"],
  ["july", "juillet", "julio", "julho", "juli", "jul", "juil"],
  ["august", "août", "aout", "agosto", "aug"],
  ["september", "septembre", "septiembre", "setembro", "sept", "sep"],
  ["october", "octobre", "octubre", "outubro", "oktober", "oct", "okt"],
  ["november", "novembre", "noviembre", "novembro", "nov"],
  ["december", "décembre", "decembre", "diciembre", "dezembro", "dezember", "dec", "déc"],
];

/** Whether a takeaway names a time of the data: a year ("2024"), or a month and its year ("April 2020", "avril 2020"). */
export function namesTime(takeaway, t) {
  const text = String(takeaway ?? "").toLowerCase();
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(String(t));
  if (!m) return false;
  if (!m[2]) return new RegExp(`(?<!\\d)${m[1]}(?!\\d)`).test(text);
  const names = MONTHS[Number(m[2]) - 1];
  if (!names) return false;
  return names.some((n) => new RegExp(`(?<![\\p{L}])${n}\\.?(?: de| of)?,? ${m[1]}(?!\\d)`, "u").test(text)) || text.includes(`${m[1]}-${m[2]}`);
}

/** Where in beat.mjs a load error was thrown, as "line N: <source>", read from the error's stack. */
function throwingLine(file, error) {
  const at = new RegExp(`${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:(\\d+)`).exec(String(error?.stack ?? ""));
  const line = at && readFileSync(file, "utf8").split("\n")[Number(at[1]) - 1]?.trim();
  return line ? ` (beat.mjs line ${at[1]}: ${line.slice(0, 200)})` : "";
}

/** A `const [A, B, C] = [x, y]` line whose names outnumber its values: the extra names are undefined and every name
 * after a missing value reads the wrong column. Returns the refusal text, naming the line and a line that works. */
function unevenDestructure(source) {
  const lines = source.split("\n");
  for (let n = 0; n < lines.length; n++) {
    const m = /^\s*(const|let|var)\s*\[([^\]]*)\]\s*=\s*\[(.*)\]\s*;?\s*$/.exec(lines[n]);
    if (!m) continue;
    const names = m[2].split(",").map((s) => s.trim()).filter(Boolean);
    const values = [];
    let depth = 0, cur = "";
    for (const ch of m[3]) {
      if (ch === "," && depth === 0) { values.push(cur.trim()); cur = ""; continue; }
      if ("([{".includes(ch)) depth++;
      if (")]}".includes(ch)) depth--;
      cur += ch;
    }
    if (cur.trim()) values.push(cur.trim());
    if (names.length <= values.length) continue;
    const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    // A name may only begin its column's name (ANNUAL for "Annual CO₂ emissions"): the exact match first, then the prefix.
    const byName = values.map((v) => {
      const col = key(/["'`]([^"'`]+)["'`]/.exec(v)?.[1] ?? "");
      return col && (names.find((name) => key(name) === col) ?? names.find((name) => key(name) && col.startsWith(key(name))));
    });
    const kept = byName.every(Boolean) && new Set(byName).size === byName.length ? byName : names.slice(0, values.length);
    return `beat.mjs line ${n + 1} gives ${names.length} names for ${values.length} values, so ${names.filter((x) => !kept.includes(x)).join(", ")} is undefined and the names after a missing value read the wrong column: write ${m[1]} [${kept.join(", ")}] = [${values.join(", ")}]`;
  }
  return null;
}

const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** A French "<month> <year>" printed in a field whose year data.json holds only as other months: the refusal text. */
function offMonth(here, beat) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath)) return null;
  const held = new Set();
  for (const row of JSON.parse(readFileSync(dataPath, "utf8")).rows ?? [])
    for (const cell of row) { const m = /^(\d{4})-(\d{2})$/.exec(String(cell)); if (m) held.add(`${m[1]}-${m[2]}`); }
  if (!held.size) return null;
  const said = new RegExp(`\\b(${MONTHS_FR.join("|")})\\s+(\\d{4})\\b`, "gi");
  for (const key of ["eyebrow", "title", "limits", "source", "unit"]) {
    for (const text of [beat[key]].flat().filter((v) => typeof v === "string")) {
      for (const [whole, name, year] of text.matchAll(said)) {
        const at = `${year}-${String(MONTHS_FR.indexOf(name.toLowerCase()) + 1).padStart(2, "0")}`;
        const ofYear = [...held].filter((h) => h.startsWith(`${year}-`));
        if (held.has(at) || !ofYear.length) continue;
        const right = ofYear.length === 1 ? `${MONTHS_FR[Number(ofYear[0].slice(5)) - 1]} ${year}` : null;
        return `${key} prints "${whole}" but data.json holds ${ofYear.join(", ")} for ${year}${right ? `: write "${text.replace(whole, right)}" — a month list is 0-based, so the month "${ofYear[0].slice(5)}" is MONTHS[${Number(ofYear[0].slice(5)) - 1}]` : ""}`;
      }
    }
  }
  return null;
}

/**
 * Rows of one name each, kept for every year of data.json: sealed2-wp-rwanda-top (Qwen3.5-9B, 2026-11-26) drew 15314
 * rows in which "Cuba" stood once a year, and spent its 15 minutes on labels printed through each other.
 */
function everyYear(here, beat) {
  const dataPath = join(here, "data.json");
  const rows = beat.rows;
  if (!existsSync(dataPath) || !Array.isArray(rows) || rows.length < 2) return null;
  if (!rows.every((r) => r && typeof r === "object" && Object.keys(r).every((k) => k === "name" || k === "value"))) return null;
  const counts = new Map();
  for (const r of rows) counts.set(r.name, (counts.get(r.name) ?? 0) + 1);
  const [name, times] = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (times < 2) return null;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = (table.columns ?? []).map((c) => c.name);
  const time = (table.columns ?? []).find((c) => c.type === "number" && /^(year|years|date|period|time|annee|année|jahr|ano|año)$/i.test(c.name))?.name;
  if (!time) return null;
  const held = new Set((table.rows ?? []).map((r) => Number(r[columns.indexOf(time)])).filter(Number.isFinite));
  if (held.size < 2) return null;
  const said = [beat.title, beat.eyebrow].flat().filter((t) => typeof t === "string").join(" ");
  const named = [...said.matchAll(/\b(\d{4})\b/g)].map((m) => Number(m[1])).find((y) => held.has(y));
  const year = named ?? Math.max(...held);
  return `beat.rows holds ${rows.length} rows for ${counts.size} names — "${name}" ${times} times, once per ${time} of data.json — so every bar is drawn ${times} times over: keep one ${time}, add .filter((r) => r[col("${time}")] === ${year}) to data.rows before .map`;
}

/**
 * What a lookup on undefined or null missed, read from data.json. Run 12 of sealed2-fr-europe-lowest (Qwen3.5-9B, 2026-11-25)
 * looked "UKR" up in entity — a code — then called toUpperCase() on the aggregates' empty codes; told only the columns, it
 * stopped after three renders.
 */
function lookupHint(here, file, text) {
  const dataPath = join(here, "data.json");
  const failed = text.match(/\b(undefined|null) is not an object \(evaluating '([^']+)'\)/);
  if (!failed || !existsSync(dataPath) || !existsSync(file)) return "";
  let table;
  try {
    table = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return "";
  }
  const columns = (table.columns ?? []).map((c) => c.name);
  const rows = table.rows ?? [];
  const label = columns.indexOf(table.columns?.find((c) => c.type === "text")?.name ?? columns[0]);
  const empty = (v) => v === null || v === undefined || v === "";
  if (failed[1] === "null") {
    const field = failed[2].split(".").at(-2);
    const at = columns.indexOf(field);
    const blank = at < 0 ? [] : rows.filter((r) => empty(r[at]));
    if (!blank.length) return "";
    return `column "${field}" is empty on ${blank.length} of ${rows.length} rows (e.g. ${JSON.stringify(blank[0][label])}): skip them before reading it (.filter((r) => r[col("${field}")])).`;
  }
  const source = readFileSync(file, "utf8");
  const said = [];
  const emptied = emptiedListHint(source, failed[2], columns, rows);
  if (emptied) said.push(emptied);
  for (const line of comparedLiteralLines(source, columns, rows, label)) if (!said.includes(line)) said.push(line);
  return said.slice(0, 3).join(" ");
}

/** Levenshtein distance, capped: returns cap + 1 as soon as the distance exceeds cap. */
function editDistance(a, b, cap = 2) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...cur) > cap) return cap + 1;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * What each `.field === "literal"` comparison in beat.mjs misses, read from data.json: the column that holds the
 * literal, or — when no cell holds it — the closest value a column does hold, with its row. sealed5-cc-asia-map
 * (Qwen3.5-9B, 2026-11-30) looked East Timor up as "TLM" where data.json codes it "TLS". `missingOnly` keeps only
 * the literals no cell holds.
 */
function comparedLiteralLines(source, columns, rows, label, missingOnly = false) {
  const said = [];
  const compared = [...source.matchAll(/\.(\w+)(?:\.to(?:Upper|Lower)Case\(\))?\s*===?\s*["']([^"'\n]{1,40})["']/g)];
  const holding = (literal) => columns.filter((_, i) => rows.some((r) => String(r[i] ?? "").toLowerCase() === literal.toLowerCase()));
  // A column that holds every value the beat compares is the one to name for each: "France" in entity and entity_fr,
  // "Italie" only in entity_fr, named one column each, sent sealed2-fr-france-italie's beat filtering on both.
  const shared = compared.map(([, , literal]) => holding(literal)).filter((h) => h.length).reduce((a, h) => a.filter((c) => h.includes(c)), columns);
  const closest = (literal) => {
    const cap = literal.length <= 4 ? 1 : 2;
    let best;
    for (const r of rows) {
      for (const cell of r) {
        if (typeof cell !== "string" || !cell) continue;
        // A subdivision code without its country prefix ("DC" for "US-DC", sealed5-us-states-map) is the nearest of all.
        const d = cell.toLowerCase().endsWith(`-${literal.toLowerCase()}`) ? 0.5 : editDistance(literal.toLowerCase(), cell.toLowerCase(), cap);
        if (d <= cap && (!best || d < best.d)) best = { d, cell, row: r };
      }
    }
    return best ? ` — closest: "${best.cell}"${label >= 0 && best.row[label] !== best.cell ? ` (${best.row[label]})` : ""}` : "";
  };
  for (const [, field, literal] of compared) {
    const own = columns.indexOf(field);
    const found = holding(literal);
    const holds = [...found.filter((c) => shared.includes(c)), ...found.filter((c) => !shared.includes(c))];
    if (own >= 0 && holds.includes(field)) continue;
    if (missingOnly && holds.length) continue;
    const line = holds.length
      ? `"${literal}" is a value of column "${holds[0]}"${own >= 0 ? `, not of "${field}"` : ""}: compare it with r[col("${holds[0]}")].`
      : `no cell of data.json is "${literal}"${closest(literal)}: look the row up by a value data.json holds.`;
    if (!said.includes(line)) said.push(line);
  }
  return said;
}

/** For an error beat.mjs throws itself: the values its comparisons look up that no cell of data.json holds. */
function ownThrowHint(here, file) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath) || !existsSync(file)) return "";
  let table;
  try {
    table = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return "";
  }
  const columns = (table.columns ?? []).map((c) => c.name);
  const label = columns.indexOf(table.columns?.find((c) => c.type === "text")?.name ?? columns[0]);
  return comparedLiteralLines(readFileSync(file, "utf8"), columns, table.rows ?? [], label, true).slice(0, 3).join(" ");
}

/**
 * A field read on an item taken from a list the beat's own filters emptied: name the list, and any `.test(r[X])` pattern
 * that matches no value of X's column but does match another column. sealed5-cc-indonesia-rise (Qwen3.5-9B, 2026-11-30)
 * tested the country-code pattern on entity; told only data.json's shape, it failed three times on `lastId.t`.
 */
function emptiedListHint(source, evaluating, columns, rows) {
  const name = evaluating.split(".")[0];
  if (!/^\w+$/.test(name)) return "";
  const taken = source.match(new RegExp(`(?:const|let|var)\\s+${name}\\s*=\\s*(\\w+)(\\.at\\(\\s*-?\\d+\\s*\\)|\\[\\s*\\d+\\s*\\]|\\.find\\(|\\.findLast\\()`));
  const parts = [];
  if (taken) parts.push(`${name} is undefined: ${taken[1]}${taken[2].startsWith(".find") ? taken[2].slice(0, -1) : taken[2]} on a list that holds no row — a filter that builds ${taken[1]} keeps nothing of data.json.`);
  const aliases = new Map([...source.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*(?:col|\w+\.columns\.findIndex)\(\s*(?:["']([^"']+)["']|\(?\w+\)?\s*=>\s*\w+\.name\s*===\s*["']([^"']+)["'])/g)].map((m) => [m[1], m[2] ?? m[3]]));
  const cells = (i) => rows.map((r) => String(r[i] ?? "")).filter((v) => v !== "");
  for (const m of source.matchAll(/\/((?:\\.|[^/\n\\])+)\/([gimsuy]*)\.test\(\s*(?:String\()?\s*\w+\[\s*(?:(\w+)|col\(\s*["']([^"']+)["']\s*\))\s*\]/g)) {
    const column = m[4] ?? aliases.get(m[3]);
    const at = columns.indexOf(column);
    if (at < 0) continue;
    let pattern;
    try {
      pattern = new RegExp(m[1], m[2].replace("g", ""));
    } catch {
      continue;
    }
    const own = cells(at);
    if (!own.length || own.some((v) => pattern.test(v))) continue;
    const other = columns.findIndex((c, i) => i !== at && cells(i).some((v) => pattern.test(v)));
    const line = other < 0
      ? `/${m[1]}/ matches no value of column "${column}" (e.g. "${own[0]}"): every row fails that filter.`
      : `/${m[1]}/ matches no value of column "${column}" (e.g. "${own[0]}") but matches column "${columns[other]}" (e.g. "${cells(other).find((v) => pattern.test(v))}"): a value that works: .test(r[col("${columns[other]}")]).`;
    if (!parts.includes(line)) parts.push(line);
  }
  return parts.join(" ");
}

/** Whether a beat reads data.json, itself or through a module beside it (the kit's `readTable` in series.mjs). */
function readsData(here, source) {
  if (/data\.json/.test(source)) return true;
  for (const [, spec] of source.matchAll(/from\s+["'](\.\/[^"']+\.mjs)["']/g)) {
    const path = join(here, spec);
    if (existsSync(path) && /data\.json/.test(readFileSync(path, "utf8"))) return true;
  }
  return false;
}

export async function importBeat(here) {
  const file = join(here, "beat.mjs");
  const uneven = existsSync(file) && unevenDestructure(readFileSync(file, "utf8"));
  if (uneven) throw new Error(`${uneven} — ${readingHint(here)}`);
  let beat;
  try {
    ({ default: beat } = await import(file));
  } catch (error) {
    if (error instanceof TypeError || error instanceof ReferenceError || error instanceof SyntaxError && !error?.errors)
    {
      const text = errorText(error);
      const line = /\(beat\.mjs line \d+: /.test(text) ? "" : throwingLine(file, error);
      const missed = lookupHint(here, file, text);
      throw new Error(`beat.mjs throws while loading: ${text}${line} — ${missed ? `${missed} ` : ""}${/data\.json/.test(text) ? "data.json is not a module to import from: read it as a file. " : ""}${readingHint(here)}`);
    }
    const top = String(error?.stack ?? "").split("\n").find((l) => /^\s*at /.test(l)) ?? "";
    if (error instanceof Error && top.includes(file)) {
      const missed = ownThrowHint(here, file);
      if (missed) error.message = `${error.message} — ${missed}`;
    }
    throw error;
  }
  if (existsSync(join(here, "data.json")) && !readsData(here, readFileSync(file, "utf8")))
    throw new Error(`beat.mjs types its rows instead of reading data.json, so the data can never refuse its title: ${readingHint(here)}`);
  if (!beat || typeof beat !== "object")
    throw new Error(`beat.mjs exports no object: end it with export default { … } (see CONTRACT.md) — ${readingHint(here)}`);
  // The gestures recorded through the craft step's typed tool (gestures.json) are the beat's staging; check() is code's.
  const recorded = join(here, "gestures.json");
  if (existsSync(recorded)) beat.gestures = JSON.parse(readFileSync(recorded, "utf8")).gestures;
  beat.check = claimCheck(here);
  const month = offMonth(here, beat);
  if (month) throw new Error(`${month} — ${readingHint(here)}`);
  const years = everyYear(here, beat);
  if (years) throw new Error(`${years} — ${readingHint(here)}`);
  if (typeof beat.format === "function") beat.format = compactLarge(beat.format, localeOf(here));
  return printable(beat);
}

/**
 * The beat's printed words as text, whatever the 12B wrote: a number where a line was expected crashed the still
 * renderer ("text.replace is not a function") three times; a template written in plain quotes printed "${96}" on the
 * plate. Words are coerced to strings and a literal "${x}" is unwrapped to x; nothing is refused for it.
 */
export function printable(beat) {
  if (!beat || typeof beat !== "object") return beat;
  const word = (v) => (v === undefined || v === null || typeof v === "function" ? v : String(v).replace(/\$\{\s*([^}]*?)\s*\}/g, "$1"));
  const words = (v) => (Array.isArray(v) ? v.map(word) : word(v));
  for (const key of ["eyebrow", "title", "limits", "source", "unit", "restLabel"]) if (key in beat) beat[key] = words(beat[key]);
  if (Array.isArray(beat.gestures))
    beat.gestures = beat.gestures.map((g) => (g && typeof g === "object" ? { ...g, ...(g.note !== undefined ? { note: word(g.note) } : {}), ...(g.card !== undefined ? { card: words(g.card) } : {}), ...(g.label !== undefined ? { label: word(g.label) } : {}) } : g));
  return beat;
}

/**
 * Every number data.json holds for each named row, in any number column. A note may state a figure of its own row
 * that the plate does not draw: a takeaway cited Centro's raw count (412) beside a per-resident rate, the core knew
 * only the drawn rates, and the fix it offered, "205 raw incidents", was false.
 */
export function rowFacts(here) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath)) return {};
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const numeric = (table.columns ?? []).map((c) => c.type === "number");
  const facts = {};
  for (const row of table.rows ?? []) {
    const numbers = row.map((cell, i) => (numeric[i] ? Number(cell) : NaN)).filter(Number.isFinite);
    for (const cell of row) if (typeof cell === "string" && cell.trim()) (facts[cell] ??= []).push(...numbers);
  }
  return facts;
}

/**
 * Every entity of data.json is a panel, or the plate says how many were left out. A 12B beat cleared the
 * hairline refusal by dropping the five smallest of sixteen countries — the subject among them — under a
 * title about all sixteen, and nothing said they were missing.
 * @param {string[]} names the panel names drawn
 * @param {string} here the beat folder
 * @param {{ foldNote?: unknown, limits?: unknown }} beat
 */
export function assertPanelsAccounted(names, here, beat, what = "panels", { values } = {}) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath)) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = table.columns ?? [];
  let at = columns.findIndex((c) => c.name === "entity");
  if (at < 0) at = columns.findIndex((c) => c.type === "text");
  if (at < 0) return;
  const all = [...new Set((table.rows ?? []).map((r) => r[at]).filter((v) => typeof v === "string" && v.trim()))];
  // A panel may carry the entity's localized name (entity_fr, written by the analyst for a non-English page) or its
  // code: gx-small-multiples web (Qwen3.5-9B, 2026-11-16) drew sixteen French names and was told "2 of 16".
  const base = columns[at].name;
  const aliases = columns.map((c, i) => (c.name.startsWith(`${base}_`) || /^code$/i.test(c.name) ? i : -1)).filter((i) => i >= 0);
  const drawn = (e) => names.includes(e) || (table.rows ?? []).some((r) => r[at] === e && aliases.some((i) => names.includes(r[i])));
  const dropped = all.filter((e) => !drawn(e));
  if (!dropped.length) return;
  const said = typeof beat.foldNote === "function" ||
    [beat.limits].flat().some((l) => typeof l === "string" && l.includes(String(all.length)) && l.includes(String(all.length - dropped.length)));
  if (said) return;
  // A part that is no row of data.json and holds exactly the rows left out is those rows, folded by hand: Germany beside
  // "Pozostali partnerzy" was refused as "1 of the 227 rows" (sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-10).
  if (what !== "panels" && Array.isArray(values) && values.length === names.length) {
    const left = (table.rows ?? []).filter((r) => dropped.includes(r[at]));
    const sums = columns.map((c, i) => (c.type === "number" ? left.reduce((t, r) => t + (Number(r[i]) || 0), 0) : NaN)).filter((t) => Number.isFinite(t) && t > 0);
    const folded = names.findIndex((n, i) => !all.includes(n) && sums.some((t) => [0, 3, 6, 9, 12].some((k) => Math.abs(values[i] * 10 ** k - t) <= t * 0.005)));
    if (folded >= 0) {
      console.log(`NOTE — ${what}: "${names[folded]}" holds the ${dropped.length} rows of data.json the plate does not name, folded`);
      return;
    }
  }
  if (what !== "panels")
    throw new Error(
      `${what} draw ${all.length - dropped.length} of the ${all.length} rows in data.json and nothing says so, so the drawn whole is not the data's; missing: ${dropped.join(", ")}. ` +
        `If the takeaway is about all of them, draw them all (the kit folds the smallest into one remainder part itself). ` +
        `If leaving some out is right, say it in limits with both counts: "${all.length - dropped.length} of the ${all.length} …" in the story's language.`,
    );
  throw new Error(
    `panels draw ${all.length - dropped.length} of the ${all.length} entities in data.json and nothing says so; missing: ${dropped.join(", ")}. ` +
      `If the takeaway is about all of them, draw them all — a panel too small to see means the scale is wrong for the claim: draw the measure the takeaway names (a share, a rate) so every panel shows. ` +
      `If leaving some out is right, keep the ones the takeaway names and add foldNote: (drawn, all) => \`\${drawn} of \${all} …\` in the story's language.`,
  );
}

const SI = { "": 1, k: 1e3, m: 1e6, g: 1e9, t: 1e12 };
const unitOf = (token) => {
  const m = /^([kmgt]?)(wh|w)$/i.exec(String(token ?? "").trim());
  return m ? { scale: SI[m[1].toLowerCase()], base: m[2].toLowerCase() } : null;
};
const spell = (scale, base) => `${Object.keys(SI).find((k) => SI[k] === scale).toUpperCase()}${base === "wh" ? "Wh" : "W"}`;

/**
 * The figure a plate prints for a value states that value in the unit it names. gx-proportional-symbol web (12B,
 * 2026-11-13): `${fr(mw / 1000, 0)} MW` printed France's 97,224.6 MW as "97 MW" on the circle and the key, and the
 * render exited 0. The column's unit is read from its name (capacity_mw); a figure with no unit we can read passes.
 */
export function assertFigureMatchesValue(figure, values, here) {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath)) return;
  const columns = JSON.parse(readFileSync(dataPath, "utf8")).columns ?? [];
  const claim = front(here)?.("claimColumn");
  const units = columns.map((c) => unitOf(String(c.name).split("_").pop())).filter(Boolean);
  const column = (claim && unitOf(String(claim).split("_").pop())) || (units.length === 1 ? units[0] : null);
  if (!column) return;
  for (const v of values.filter((x) => Number.isFinite(x) && x !== 0)) {
    const printed = String(figure(v));
    const m = /(-?[\d\s  .,]*\d)\s*([A-Za-z]+)/.exec(printed);
    const unit = m && unitOf(m[2]);
    if (!unit || unit.base !== column.base) continue;
    const raw = m[1].replace(/[\s  ]/g, "");
    const n = Number(/,\d{1,2}$/.test(raw) || !raw.includes(".") ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    const factor = unit.scale / column.scale;
    const dec = (raw.split(/[.,]/)[1] ?? "").length;
    if (Math.abs(n * factor - v) <= Math.max(0.6 * 10 ** -dec * factor, Math.abs(v) * 0.005)) continue;
    const up = [1, 1e3, 1e6, 1e9].map((f) => f * column.scale).filter((s) => s >= column.scale && Math.abs(v * column.scale) / s >= 1).pop();
    const works = `${+(v * column.scale / up).toPrecision(3)} ${spell(up, column.base)}`;
    throw new Error(`figure(${v}) prints "${printed}", but ${v} is in ${spell(column.scale, column.base)} (data.json's column unit): a figure divided by a thousand names the next unit — a value that works: "${works}"`);
  }
}

const stem = (s) => norm(s).replace(/[^a-z]/g, "").slice(0, 4);

/**
 * Symbols that sum data.json's rows per place, with every row of one category left out. The 12B's bubble map web
 * (2026-11-14) listed six low-carbon fuels and not Nuclear, under a subject naming the nuclear plants: France drew
 * 34 GW where data.json holds 97, and every guard passed. A category the plate states it leaves out passes, unless
 * the storyboard's subject or takeaway names it.
 * @param {{ name: string, iso?: string, value: number }[]} symbols one per place, or one per row named by its place
 * @param {string} here the beat folder
 * @param {string} said the plate's own words (title, standfirst, limits, notes)
 */
export function assertNoCategoryDropped(symbols, here, said = "") {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath) || symbols.length < 3) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = table.columns ?? [];
  const field = front(here);
  // The claim's column, or else every quantity data.json holds (coordinates and years are not summed).
  const claim = columns.findIndex((c) => c.name === field?.("claimColumn") && c.type === "number");
  const measures = claim >= 0 ? [claim] : columns.map((c, i) => (c.type === "number" && !/^(lon|lng|long|longitude|lat|latitude|x|y|year|annee|année)$/i.test(c.name) ? i : -1)).filter((i) => i >= 0);
  for (const measure of measures) dropsAt(measure);
  function dropsAt(measure) {
  const texts = columns.map((c, i) => (c.type === "text" ? i : -1)).filter((i) => i >= 0);
  const shapes = join(here, "shapes.geojson");
  const features = existsSync(shapes) ? JSON.parse(readFileSync(shapes, "utf8")).features ?? [] : [];
  const keyOf = (name, iso) => iso ?? (codeFor(name, features)?.exact ? codeFor(name, features).code : norm(name));
  // Symbols drawn one per row (a video's stations) add up per place like one per place.
  const drawn = new Map();
  for (const s of symbols) {
    const key = keyOf(s.name, s.iso && String(s.iso));
    const had = drawn.get(key);
    drawn.set(key, { name: s.name, value: (had?.value ?? 0) + Number(s.value) });
  }
  // The place column: the text column most of whose values key to a drawn symbol.
  const placeAt = texts
    .map((i) => ({ i, hits: new Set(table.rows.map((r) => keyOf(String(r[i]))).filter((k) => drawn.has(k))).size }))
    .reduce((a, b) => (b.hits > a.hits ? b : a), { i: -1, hits: 0 });
  // Symbols with no place name are held to the total of every row.
  const byPlace = placeAt.hits >= Math.max(3, drawn.size / 2);
  if (!byPlace) {
    if (symbols.some((s) => s.name || s.iso)) return;
    drawn.clear();
    drawn.set("*", { name: "the map", value: symbols.reduce((a, s) => a + Number(s.value), 0) });
  }
  const totals = new Map();
  const byCategory = new Map(); // `${column}\u0000${value}` -> Map(place -> sum)
  for (const r of table.rows) {
    const key = byPlace ? keyOf(String(r[placeAt.i])) : "*";
    const v = cell(r[measure]);
    if (!drawn.has(key) || !Number.isFinite(v)) continue;
    totals.set(key, (totals.get(key) ?? 0) + v);
    for (const i of texts) {
      if (byPlace && i === placeAt.i) continue;
      const cat = `${columns[i].name}\u0000${r[i]}`;
      const m = byCategory.get(cat) ?? new Map();
      m.set(key, (m.get(key) ?? 0) + v);
      byCategory.set(cat, m);
    }
  }
  const places = [...totals.keys()];
  // One power-of-ten scale for every symbol (MW drawn as GW), the one that brings most places closest to their total.
  const scale = [...Array(13)].map((_, k) => 10 ** (k - 6)).reduce((a, b) => {
    const off = (s) => places.reduce((acc, p) => acc + Math.abs(Math.log((drawn.get(p).value * s) / totals.get(p) || 1e-12)), 0);
    return off(b) < off(a) ? b : a;
  });
  const near = (v, h) => Math.abs(v - h) <= Math.max(0.015 * h, 0.5 / scale);
  for (const [cat, sums] of byCategory) {
    const hit = places.filter((p) => (sums.get(p) ?? 0) > 0.02 * totals.get(p));
    if (hit.length < Math.min(2, places.length)) continue;
    const without = hit.filter((p) => near(drawn.get(p).value * scale, totals.get(p) - sums.get(p)));
    if (without.length < 0.8 * hit.length) continue;
    const [column, value] = cat.split("\u0000");
    const named = [field?.("subject"), field?.("takeaway")].some((t) => t && stem(value) && norm(t).replace(/[^a-z ]/g, "").includes(stem(value)));
    const stated = stem(value) && norm(said).replace(/[^a-z ]/g, "").includes(stem(value));
    if (stated && !named) continue;
    const p = hit.reduce((a, b) => (sums.get(b) > sums.get(a) ? b : a));
    const rowsOf = table.rows.filter((r) => String(r[columns.findIndex((c) => c.name === column)]) === value).length;
    throw new Error(
      `the symbols leave out every ${column} "${value}" row (${rowsOf} rows of data.json): ${drawn.get(p).name} draws ${+(drawn.get(p).value).toPrecision(6)} where data.json holds ${+(totals.get(p) / scale).toPrecision(6)} with them${named ? ` — and the storyboard's subject names it` : ""}. Sum every row of each place, ${value} included${named ? "" : `, or say on the plate that ${value} is left out`}`,
    );
  }
  }
}

// Every way a reader may write a country on the plate: the map's own name, data.json's spelling, and its name in the
// languages Splash writes in, by ISO-2 through Intl ("Syrie", "Algérie", "Maroc").
let spoken;
const twoOf = new Map(); // ISO-3 -> ISO-2, for the name a sentence in the story's language gives
function spokenNames(features) {
  if (spoken) return spoken;
  spoken = new Map();
  const langs = LANGUAGES.map((l) => new Intl.DisplayNames([l], { type: "region" }));
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 26; j++) {
      const two = String.fromCharCode(65 + i, 65 + j);
      const en = langs[0].of(two);
      if (!en || en === two) continue;
      const hit = codeFor(en, features);
      if (!hit?.exact) continue;
      if (!twoOf.has(hit.code)) twoOf.set(hit.code, two);
      const names = spoken.get(hit.code) ?? new Set();
      for (const d of langs) names.add(words(d.of(two)));
      spoken.set(hit.code, names);
    }
  return spoken;
}
const words = (s) => ` ${norm(s).replace(/[^a-z]+/g, " ").trim()} `;
const NOT_DRAWN = { fr: "Hors carte : ", en: "Not on the map: ", de: "Nicht auf der Karte: ", es: "Fuera del mapa: ", it: "Fuori dalla mappa: ", pt: "Fora do mapa: ", nl: "Niet op de kaart: " };
const LEFT_OUT = /\b(hors|sauf|exclu|ecart|laisse|omis|sans|ohne|ausgenommen|excepto|sin|fuera|fora|tranne|nicht auf|niet op|escluso|exclud|except|left out|leaves out|omit|outside|not shown|not drawn)/;

/**
 * The places data.json holds and the symbols leave out, held to the plate's own words. The 12B's bubble map web
 * (2026-11-14) filtered "Syrian Republic" where data.json writes "Syrian Arab Republic": its standfirst left Syria out,
 * the map drew it, and every guard passed. A place left out must be named on the plate, unless the symbols are the
 * largest places (a top-N cut); a place a sentence leaves out must not be drawn.
 * @param {{ name: string, iso?: string, value: number }[]} symbols
 * @param {string} here the beat folder
 * @param {string} said the plate's own words
 */
/** The drawn countries' box, padded as a camera on them pads it (geo-frame.mjs). */
function frameOf(parts) {
  if (!parts.length) return undefined;
  const west = Math.min(...parts.map((b) => b.west)), east = Math.max(...parts.map((b) => b.east));
  const south = Math.min(...parts.map((b) => b.south)), north = Math.max(...parts.map((b) => b.north));
  const pad = Math.max(2, 0.12 * Math.max(east - west, north - south));
  return { west: west - pad, east: east + pad, south: south - pad, north: north + pad };
}

export function assertPlacesLeftOutStated(symbols, here, said = "") {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath) || symbols.length < 3) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const columns = table.columns ?? [];
  const shapes = join(here, "shapes.geojson");
  const features = existsSync(shapes) ? JSON.parse(readFileSync(shapes, "utf8")).features ?? [] : [];
  const keyOf = (name, iso) => iso ?? (codeFor(name, features)?.exact ? codeFor(name, features).code : norm(name));
  const drawn = new Set(symbols.filter((s) => s.name || s.iso).map((s) => keyOf(s.name, s.iso && String(s.iso))));
  const place = columns
    .map((c, i) => (c.type === "text" ? i : -1))
    .filter((i) => i >= 0)
    .map((i) => ({ i, hits: new Set(table.rows.map((r) => keyOf(String(r[i]))).filter((k) => drawn.has(k))).size }))
    .reduce((a, b) => (b.hits > a.hits ? b : a), { i: -1, hits: 0 });
  if (place.hits < Math.max(3, drawn.size / 2)) return;
  const measure = columns.findIndex((c) => c.name === front(here)?.("claimColumn") && c.type === "number");
  const m = measure >= 0 ? measure : columns.findIndex((c) => c.type === "number" && !/^(lon|lng|long|longitude|lat|latitude|x|y|year)$/i.test(c.name));
  const held = new Map(); // key -> { name, total }
  for (const r of table.rows) {
    const name = String(r[place.i]);
    const k = keyOf(name);
    const had = held.get(k) ?? { name, total: 0 };
    const v = m >= 0 ? cell(r[m]) : 0;
    had.total += Number.isFinite(v) ? v : 0;
    held.set(k, had);
  }
  const known = spokenNames(features);
  const namesOf = (k, name) => new Set([words(name), ...(known.get(k) ?? []), ...features.filter((f) => f.properties?.iso === k).map((f) => words(f.properties.name))]);
  const named = (text, k, name) => [...namesOf(k, name)].some((n) => n.trim() && text.includes(n));
  const text = words(said);
  // Symbols that are the map's countries: a place with no outline (an aggregate such as "Africa (UN)") or whose outline
  // lies outside the drawn countries' frame (a world table on a Europe map) is outside the frame, not left out by a
  // filter (sealed2-fr-europe-lowest, 2026-11-25). The shapes file is the world's, so the frame is the drawn countries'.
  const onMap = new Set(features.map((f) => f.properties?.iso).filter(Boolean));
  const countries = onMap.size > 0 && [...drawn].filter((k) => onMap.has(k)).length >= drawn.size / 2;
  const partsOf = (k) => features.filter((f) => f.properties?.iso === k).flatMap(mainParts);
  const frame = countries ? frameOf([...drawn].filter((k) => onMap.has(k)).flatMap(partsOf)) : undefined;
  const inFrame = (k) => !frame || partsOf(k).some((b) => b.east >= frame.west && b.west <= frame.east && b.north >= frame.south && b.south <= frame.north);
  const out = [...held].filter(([k]) => !drawn.has(k) && (!countries || (onMap.has(k) && inFrame(k))));
  // A sentence that leaves places out names no drawn place.
  for (const sentence of String(said).split(/[.;:!?\n]+/)) {
    const s = words(sentence);
    if (!LEFT_OUT.test(s) || !out.some(([k, h]) => named(s, k, h.name))) continue;
    const both = [...held].filter(([k, h]) => drawn.has(k) && named(s, k, h.name));
    if (both.length)
      throw new Error(`the plate leaves out ${both.map(([, h]) => h.name).join(", ")} ("${sentence.trim()}"), but the symbols draw ${both.length > 1 ? "them" : "it"}: data.json writes ${both.map(([, h]) => JSON.stringify(h.name)).join(", ")} — filter that exact spelling, or drop ${both.length > 1 ? "them" : "it"} from the sentence`);
  }
  const unsaid = out.filter(([k, h]) => !named(text, k, h.name));
  if (!unsaid.length) return;
  const smallest = Math.min(...[...held].filter(([k]) => drawn.has(k)).map(([, h]) => h.total));
  if (m >= 0 && out.every(([, h]) => h.total <= smallest)) return;
  const lang = String(front(here)?.("language") ?? "en").toLowerCase().slice(0, 2);
  const label = NOT_DRAWN[lang] ?? NOT_DRAWN.en;
  const shown = (k, name) => { try { return twoOf.has(k) ? new Intl.DisplayNames([lang], { type: "region" }).of(twoOf.get(k)) : name; } catch { return name; } };
  const sentence = `${label}${out.map(([k, h]) => shown(k, h.name)).join(", ")}.`;
  throw new Error(`the symbols leave out ${unsaid.length} of data.json's ${held.size} places without a word on the plate: ${unsaid.slice(0, 6).map(([, h]) => JSON.stringify(h.name)).join(", ")}${unsaid.length > 6 ? ", …" : ""} — a value that works: add to limits "${sentence}" (or draw them)`);
}

const MARK = "(?:cercles?|disques?|bulles?|symboles?|circles?|bubbles?|discs?|kreis(?:e)?|c[ií]rculos?|cerchi[oa]?|cirkels?)";
const EACH = "(?:par|pour chaque|per|for each|for every|pro|je|por|para cada|ogni|por cada)";
const PER_COUNTRY = { fr: "un cercle par pays", en: "one circle per country", de: "ein Kreis pro Land", es: "un círculo por país", it: "un cerchio per paese", pt: "um círculo por país", nl: "één cirkel per land" };
const COUNTRY_WORDS = /^(pays|country|countries|nation|nations|land|lander|pais|paises|paese|paesi|landen|etat|etats|state|states)$/;

/**
 * What one circle stands for, held to the plate's words. Qwen3.5-9B's bubble map web (2026-11-13) summed data.json's
 * plants into one circle per country, and limits and alt still said "Un cercle par centrale", copied from the
 * storyboard. When the symbols sum several rows of data.json, "one circle per X" must name what they sum to.
 * @param {{ name: string, value: number }[]} symbols
 * @param {string} here the beat folder
 * @param {string} said the plate's own words, alt included
 */
export function assertSymbolUnitStated(symbols, here, said = "") {
  const dataPath = join(here, "data.json");
  if (!existsSync(dataPath) || symbols.length < 3) return;
  const table = JSON.parse(readFileSync(dataPath, "utf8"));
  const rows = table.rows ?? [];
  if (rows.length < symbols.length * 1.5) return;
  const shapes = join(here, "shapes.geojson");
  const features = existsSync(shapes) ? JSON.parse(readFileSync(shapes, "utf8")).features ?? [] : [];
  const keyOf = (name, iso) => iso ?? (codeFor(name, features)?.exact ? codeFor(name, features).code : norm(name));
  const names = new Set(symbols.map((s) => keyOf(String(s.name ?? ""), s.iso && String(s.iso))));
  const place = (table.columns ?? [])
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.type === "text")
    .map(({ c, i }) => ({ c, i, hits: new Set(rows.map((r) => keyOf(String(r[i]))).filter((v) => names.has(v))).size }))
    .reduce((a, b) => (b.hits > a.hits ? b : a), { c: null, hits: 0 });
  if (!place.c || place.hits < Math.max(3, symbols.length / 2)) return;
  // A circle whose value is one cell of its place's rows draws that row, not a sum: a panel of every year that the beat
  // filtered to one (sealed2-fr-europe-lowest, 2026-11-25, 19 166 rows for 62 circles).
  const cells = new Map();
  for (const r of rows) {
    const k = keyOf(String(r[place.i]));
    const had = cells.get(k) ?? [];
    for (const v of r) if (typeof v === "number") had.push(v);
    cells.set(k, had);
  }
  const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
  if (symbols.every((s) => (cells.get(keyOf(String(s.name ?? ""), s.iso && String(s.iso))) ?? []).some((v) => close(v, Number(s.value))))) return;
  const onMap = new Set(features.map((f) => f.properties?.iso).filter(Boolean));
  const country = /countr|pays|nation|land|iso/i.test(place.c.name) || [...names].filter((k) => onMap.has(k)).length >= names.size / 2;
  const unit = country ? null : norm(place.c.name);
  const lang = String(front(here)?.("language") ?? "en").toLowerCase().slice(0, 2);
  const works = country ? (PER_COUNTRY[lang] ?? PER_COUNTRY.en) : `one circle per ${place.c.name}`;
  // The noun may follow an adjective: "one circle per European country".
  const per = new RegExp(`\\b(${MARK}\\s+${EACH}\\s+([\\p{L}-]+)(?:\\s+([\\p{L}-]+))?)`, "giu");
  for (const [, phrase, ...nouns] of String(said).matchAll(per)) {
    const fits = (noun) => {
      const n = norm(noun ?? "").replace(/[^a-z]/g, "");
      return n && (country ? COUNTRY_WORDS.test(n) : n.startsWith(unit.slice(0, 4)));
    };
    if (nouns.some(fits)) continue;
    throw new Error(`the plate says "${phrase}", but the symbols draw one circle per ${place.c.name}: ${symbols.length} circles summing data.json's ${rows.length} rows — a value that works: "${works}" (in limits and alt alike), or draw one circle per row`);
  }
}

/**
 * A value spliced into a sentence that came out empty. The 12B's bubble map web (2026-11-14, i17) emptied its own
 * `labelled` after a label refusal, and alt read "viennent ensuite . Ces cercles…": the template's list was empty
 * and no guard read the words. A word followed by a space and "." or ",", an empty list item (", ,"), or a literal
 * undefined/NaN/null is a splice the plate cannot print.
 * @param {Record<string, unknown>} fields the plate's printed words by field name
 */
export function assertNoEmptySplice(fields) {
  const bad = /(\S+\s+[.,](?=\s|$))|(,\s*,)|\b(undefined|NaN|null)\b|\[object Object\]/u;
  for (const [field, value] of Object.entries(fields)) {
    for (const text of [value].flat()) {
      if (typeof text !== "string") continue;
      const m = bad.exec(text);
      if (!m) continue;
      const at = text.slice(Math.max(0, m.index - 30), m.index + m[0].length);
      throw new Error(
        `${field} prints "${m[0].trim()}" ("…${at.trim()}"): a value spliced into the sentence came out empty — a value that works: ` +
          `when the list or value can be empty, write the sentence without it (e.g. \`list.length ? \`… \${list.join(", ")}.\` : ""\`), or fix what emptied it`,
      );
    }
  }
}

/**
 * "The N largest … make up 100 %" states the whole as a part: the share was summed over a slice that held every row,
 * most often `ranked.slice(0, N)` over the symbols when the sentence ranks the rows under them (i19, 12B, 2026-11-14:
 * "Ces 100 premiers sites couvrent 100 %" over 41 country circles; the 89 largest sites carry 40.8 %).
 */
export function assertNoWholeAsPart(fields, { symbols } = {}) {
  const top = /\b(\d[\d\s ]*)\s+(?:premi(?:er|ère)s|plus\s+grand(?:e)?s|largest|biggest|first|top)\b|\b(?:top|premiers?)\s+(\d+)\b/giu;
  const whole = /(?<![\d,.])100(?:[.,]0+)?\s*%/u;
  for (const [field, value] of Object.entries(fields)) {
    for (const text of [value].flat()) {
      if (typeof text !== "string") continue;
      for (const sentence of text.split(/(?<=[.;!?])\s+/u)) {
        top.lastIndex = 0;
        const m = top.exec(sentence);
        if (!m || !whole.test(sentence.slice(m.index + m[0].length))) continue;
        const n = (m[1] ?? m[2]).replace(/\D/g, "");
        throw new Error(
          `${field} says the ${n} first make up 100 % ("${sentence.trim().slice(0, 120)}"): a part stated as the whole — the share was summed over a slice that held every row` +
            (symbols ? ` (slicing ${n} out of the ${symbols} symbols keeps them all)` : "") +
            ` — a value that works: rank and slice the rows the sentence counts (data.json's own rows), then divide by the same total`,
        );
      }
    }
  }
}

/**
 * A circle drawn under the legibility floor reads as no data. The shared area scale refuses it in its own keys and
 * asks for a larger anchor radius, a constant the beat cannot touch (i18, 12B, 2026-11-14): this names the places
 * and the smallest value a circle can be drawn at, in the beat's own terms.
 */
export function assertNoneUnderFloor(rows, { maxRadius, floor, exponent }) {
  const max = Math.max(...rows.map((r) => r.value));
  const radius = (v) => maxRadius * (v / max) ** exponent;
  const under = rows.filter((r) => radius(r.value) < floor);
  if (!under.length) return;
  const least = Math.ceil(max * (floor / maxRadius) ** (1 / exponent));
  const names = under.slice(0, 8).map((r) => r.name).join(", ") + (under.length > 8 ? `, … (${under.length - 8} more)` : "");
  throw new Error(
    `symbols: ${under.length} of ${rows.length} places are drawn under the ${floor} px legibility floor (${names}): beside the largest, their circles read as no data — a value that works: keep the symbols with value >= ${least} and leave out the ${under.length} others, then say on the plate which ones are not drawn (the refusal that follows gives the sentence)`,
  );
}

/** True when `headline` is `takeaway` with whole "; " clauses removed, every removed clause stating a figure. */
function droppedFigureClauses(takeaway, headline) {
  const clauses = takeaway.split(/\s*;\s*/u);
  const kept = headline.split(/\s*;\s*/u);
  if (clauses.length < 2 || kept.length >= clauses.length) return false;
  let at = 0;
  const dropped = [];
  for (const c of clauses) {
    if (at < kept.length && c === kept[at]) at++;
    else dropped.push(c);
  }
  return at === kept.length && dropped.every((c) => /\d/.test(c));
}

/**
 * The key's accent line counts the subject group. When the cut leaves some of the group's circles undrawn, the drawn
 * count is not the group's: Qwen3.5-9B's plate said "69 sites nucléaires" of 72 (gx-proportional-symbol static,
 * 2026-11-14), the worked example's own line. The drawn count may stand beside the whole, never alone.
 */
export function assertSubjectCountWhole(note, { drawnSubject, totalSubject } = {}) {
  if (typeof note !== "string" || drawnSubject === totalSubject || drawnSubject == null || totalSubject == null) return;
  const counts = readFigures(note).map((f) => f.magnitude);
  if (counts.includes(drawnSubject) && !counts.includes(totalSubject))
    throw new Error(
      `subjectNote(cut) prints ${drawnSubject} ("${note}"), the subject circles the cut leaves drawn, as if it were the group: ${totalSubject} rows are subject rows, ${totalSubject - drawnSubject} of them under the cut — a value that works: print cut.totalSubject (\`\${cut.totalSubject} …\`), or both (\`\${cut.totalSubject} …, \${cut.drawnSubject} drawn\`)`,
    );
}

/**
 * The sentence a plate prints when its frame draws only some rows, in the story's language: two bare numbers ran into
 * the journalist's limits as "10 / 166 Lower or single chamber only." (sealed2-wp-rwanda-top, 12B, 2026-11-25).
 * @param {string | undefined} language
 */
/**
 * The scope line a static plate prints before the standfirst: the beat's own sentence, closed, or the language's. Qwen
 * wrote `(shown, all) => \`The ${shown} largest of ${all}\`` and the plate read "The 8 largest of 166 Lower or single
 * chamber only." (sealed2-wp-rwanda-top seeded, 2026-11-26).
 */
export function closedScope(scope, language) {
  if (typeof scope !== "function") return scopeSentence(language);
  return (shown, all) => {
    const said = String(scope(shown, all)).trim();
    return /[.!?…]["»”’)]*$/u.test(said) ? said : `${said}.`;
  };
}

export function scopeSentence(language) {
  const lang = String(language ?? "en").toLowerCase().slice(0, 2);
  const say = { en: (s, a) => `${s} of ${a} shown.`, fr: (s, a) => `${s} sur ${a} affichés.`, de: (s, a) => `${s} von ${a} gezeigt.`, es: (s, a) => `${s} de ${a} mostrados.`, it: (s, a) => `${s} su ${a} mostrati.`, pt: (s, a) => `${s} de ${a} mostrados.`, nl: (s, a) => `${s} van ${a} getoond.` }[lang];
  return say ?? ((s, a) => `${s} / ${a}.`);
}

const GREEK_LATIN = { α: "a", β: "v", γ: "g", δ: "d", ε: "e", ζ: "z", η: "i", θ: "th", ι: "i", κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "y", φ: "f", χ: "ch", ψ: "ps", ω: "o" };
/** A name as its letters sound in Latin: accents off, Greek spelled out, doubled letters and a leading h dropped. */
const sounded = (name) =>
  String(name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/./gu, (c) => GREEK_LATIN[c] ?? c)
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/^h/, "");

/**
 * The unit a beat's subject names: spelled as data.json spells it, or in the story's own script ("Καλαμάτα" for
 * Kalamata: sealed6-gr-summer-maxima run 10, 12B, 2026-12-06, refused with no next step). Any other name is refused
 * with the units' names.
 */
export function subjectUnit(units, subject) {
  // A row-shaped subject ({ name, code }) reads its fields: one named the very unit the refusal then listed
  // (sealed6-gr-summer-maxima rerun, Qwen3.5-9B, 2026-12-10).
  if (subject && typeof subject === "object") {
    const fields = Object.values(subject).filter((v) => typeof v === "string");
    const hit = units.find((u) => fields.includes(u.name));
    if (hit) return hit;
    subject = fields[0] ?? JSON.stringify(subject);
  }
  const exact = units.find((u) => u.name === String(subject));
  if (exact) return exact;
  const s = sounded(subject);
  const same = s.length >= 4 ? units.filter((u) => sounded(u.name) === s) : [];
  if (same.length === 1) return same[0];
  throw new Error(`subject ${JSON.stringify(subject)} is not a unit's name: the units are ${units.map((u) => u.name).join(", ")} — give subject one of them, spelled as data.json spells it`);
}
