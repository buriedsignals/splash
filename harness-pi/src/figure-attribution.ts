// A figure printed after a place's name must be one of that place's numbers in data.json. The 12B gave South Sudan
// Sudan's 66.0 % (it looked the row up by SDN) and swapped Bangladesh's and Nigeria's series in an alt; every value
// existed in data.json, so no figure guard saw it (sealed4 el-africa-map and el-bangladesh-nigeria, 2026-11-29).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { localNames, placeNamesOf } from "../craft/_shared/country-names.mjs";
import { figuresIn } from "../craft/_shared/gesture-core.mjs";

type Table = { columns?: { name: string; type?: string }[]; rows?: unknown[] };
export type Misattribution = {
  path: string;
  name: string;
  figure: string;
  owner: string;
  own: number[];
};

const fold = (c: string) => {
  const f = c.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return f.length === 1 ? f : c.toLowerCase();
};
// Folded char by char so every index still points into the original text.
const foldKeep = (s: string) => s.split("").map(fold).join("");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE = /^[A-Z]{2,3}$/;
// A quantity derived from two places (a gap, a ratio, an average) is no place's own value.
const CUE =
  /(?<![\p{L}])(difference|differ|gap|gaps|times|ratio|average|mean|total|sum|écart|ecart|différence|fois|moyenne|somme|soit|above|below|over|under|exceed|exceeds|exceeding|than|dépasse|dépassent|dépassant|plus|moins|au-dessus|dessous|supérieur|supérieure|inférieur|inférieure|que)(?![\p{L}])/iu;
const POINTS = /^\S+\s*(percentage\s+|de\s+)?(points?(\(s\))?|pp|pts)(?![\p{L}])/iu;
// A figure a place's name owns stands right after it: "South Sudan (66.0 %)", "le Nigeria passe de 32,0 % à 99,5 %".
const NEAR = 40;
const TABLE_PATH = /^(rows|data|points|series|values|table|cells|items|records)(\b|\[|\.)/;
const SENTENCE = /[.!?;](?=\s|$)/;
// A figure followed by a preposition and the next place is that place's, not the one before it: "45.5 per cent in
// Finland's, against 14.7 per cent in Cyprus", "99,5 % au Bangladesh et de 62,5 % au Nigeria" (24 false refusals).
const LEADS_TO_NEXT =
  /^[\s\p{P}]*(?:\p{L}+[\s\p{P}]+){0,4}?(?:in|au|aux|en|pour|for|à|de|du|des|of|at|chez)(?:\s+(?:the|la|le|les)|\s*l['’])?\s*$/iu;
// A region or an income group averages many places; any country's figure may match one of its years by chance.
const AGGREGATE =
  /^(world|monde|europe|africa|afrique|asia|asie|americas?|amérique.*|north america|south america|latin america.*|oceania|océanie|middle east.*|sub-saharan.*|european union.*|union européenne.*|.*income.*|.*\((wb|who|un|owid|imf|oecd)\))$/i;

function entities(table: Table) {
  const rows = (table.rows ?? []).filter(Array.isArray) as unknown[][];
  const byName = new Map<string, number[]>();
  for (const row of rows) {
    const numbers = row.filter(
      (v): v is number => typeof v === "number" && Number.isFinite(v),
    );
    for (const cell of row)
      if (typeof cell === "string" && cell.trim()) {
        const own = byName.get(cell) ?? [];
        own.push(...numbers);
        byName.set(cell, own);
      }
  }
  // Every spelling of the same rows is one place: "South Sudan", "SSD", "Soudan du Sud".
  const key = new Map<string, string>();
  for (const row of rows) {
    const names = row.filter(
      (v): v is string => typeof v === "string" && v.trim() !== "",
    );
    const head = names[0];
    if (head) for (const n of names) if (!key.has(n)) key.set(n, head);
  }
  const aggregate = new Set<string>();
  for (const row of rows) {
    const names = row.filter((v): v is string => typeof v === "string" && v.trim() !== "");
    if (names.some((n) => AGGREGATE.test(n.trim()) || /^(OWID_|WB_)/.test(n))) for (const n of names) aggregate.add(n);
  }
  return { byName, key, aggregate, shares: sharesOf(rows) };
}

// What each name's rows make of the whole, per numeric column, in per cent: the whole is every row sharing the row's
// other numbers (its year). "Hydro produced 52.8 per cent" is Hydro's share of 2025, not any row's reading.
function sharesOf(rows: unknown[][]) {
  const shares = new Map<string, number[]>();
  const width = Math.max(0, ...rows.map((r) => r.length));
  for (let c = 0; c < width; c++) {
    const wholes = new Map<string, { total: number; count: number; byName: Map<string, number> }>();
    for (const row of rows) {
      const v = row[c];
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) continue;
      const at = JSON.stringify(row.filter((x, i) => i !== c && typeof x === "number"));
      const whole = wholes.get(at) ?? { total: 0, count: 0, byName: new Map() };
      whole.total += v;
      whole.count += 1;
      for (const cell of row)
        if (typeof cell === "string" && cell.trim()) whole.byName.set(cell, (whole.byName.get(cell) ?? 0) + v);
      wholes.set(at, whole);
    }
    for (const { total, count, byName } of wholes.values())
      if (count > 1 && total > 0)
        for (const [name, part] of byName) shares.set(name, [...(shares.get(name) ?? []), (part / total) * 100]);
  }
  return shares;
}

const isShare = (n: ReturnType<typeof figuresIn>[number], shares: number[]) =>
  shares.some((x) => Math.abs(n.value - x) <= 0.5 * 10 ** -n.decimals + 1e-9);

function spans(text: string, names: string[]) {
  const hay = foldKeep(text);
  const out: { name: string; start: number; end: number }[] = [];
  for (const name of names) {
    const spellings = CODE.test(name)
      ? [name]
      : [name, ...localNames(name), ...placeNamesOf(name)];
    for (const s of new Set(spellings)) {
      // A code is matched as written: folded, "AND" would be the word "and" and "TLS" would match nothing.
      const words = (CODE.test(name) ? s : foldKeep(s))
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean);
      if (!words.length) continue;
      const body = words.map(escape).join("[^\\p{L}\\p{N}]+");
      const re = new RegExp(
        `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`,
        CODE.test(name) ? "gu" : "giu",
      );
      for (const m of (CODE.test(name) ? text : hay).matchAll(re))
        out.push({ name, start: m.index, end: m.index + m[0].length });
    }
  }
  // A name read only inside a longer named place is not named: "North Vale" does not name "Vale".
  return out
    .filter(
      (s) =>
        !out.some(
          (o) =>
            o !== s &&
            o.end - o.start > s.end - s.start &&
            o.start <= s.start &&
            s.end <= o.end,
        ),
    )
    .sort((a, b) => a.start - b.start);
}

const holds = (n: ReturnType<typeof figuresIn>[number], values: number[]) =>
  values.some((v) =>
    // A printed share is never a hundredth of a value: read so, "1 %" would hold for anything from 50 to 149.
    [v, v * 100, ...(n.percent ? [] : [v / 100]), ...(n.exp ? [v / 10 ** n.exp] : [])].some(
      (x) =>
        (n.value !== 0 || x === 0) &&
        Math.abs(n.value - x) <= 0.5 * 10 ** -n.decimals + 1e-9,
    ),
  );

// The figure stands right after the name, at most two words away ("South Sudan (66.0 %)", "le Nigeria passe de 32,0 %"),
// and the next one is chained to it ("… à 99,5 %"). A figure further away belongs to the clause, not to the name: "Iceland's
// parliament and 45.5 per cent in Finland's" (sealed2-wp-europe-map).
const ATTACHED = /^[\s\p{P}]*(?:[\p{L}']+[\s\p{P}]+){0,2}$/u;
const CHAIN = /^\s*(%|per ?cent|pour ?cent)?[\s\p{P}]*(to|à|a|and|et|then|puis|–|-|→)?[\s\p{P}]*$/iu;

// The owner was named earlier in the sentence and no figure was spent on it since: the figure may be the owner's, read
// back across the name ("la France a un taux supérieur à celui de l'Italie : 1,64").
function pendingBefore(
  text: string,
  found: { name: string; start: number; end: number }[],
  s: { start: number },
  owner: string,
  key: Map<string, string>,
) {
  const last = found.filter((f) => f.start < s.start && (key.get(f.name) ?? f.name) === owner).at(-1);
  if (!last) return false;
  const between = text.slice(last.end, s.start);
  return !SENTENCE.test(between) && figuresIn(between).length === 0;
}

/** The first figure a text prints after a place's name that data.json holds only for another place. */
export function misattributedFigure(
  texts: { path: string; text: string }[],
  table: Table,
): Misattribution | null {
  const { byName, key, aggregate, shares } = entities(table);
  // A code is no name in prose ("PER", "EST", "AND" in a capitalised title); it only refers as a whole string (a mark).
  const names = [...byName.keys()].filter((n) => !CODE.test(n) && !aggregate.has(n));
  // The table the beat hands its kit is no prose and refers to every place at once.
  const prose = texts.filter((t) => !TABLE_PATH.test(t.path));
  // The place a misread figure belongs to is one the beat itself refers to: named in its prose, or given as a mark.
  // Any place at all matched a gap or a count by chance (130 false refusals in 737 kept beats).
  const referred = new Set<string>();
  for (const { text } of prose) {
    if (byName.has(text.trim())) referred.add(key.get(text.trim()) ?? text.trim());
    for (const s of spans(text, names)) referred.add(key.get(s.name) ?? s.name);
  }
  for (const { path, text } of prose) {
    const found = spans(text, names);
    for (const [i, s] of found.entries()) {
      let window = text.slice(s.end, found[i + 1]?.start ?? text.length);
      const stop = [window.search(SENTENCE), window.search(CUE)].filter(
        (x) => x >= 0,
      );
      if (stop.length) window = window.slice(0, Math.min(...stop));
      window = window.slice(0, NEAR);
      const place = key.get(s.name) ?? s.name;
      const own = [
        ...new Set(
          names
            .filter((n) => (key.get(n) ?? n) === place)
            .flatMap((n) => byName.get(n) ?? []),
        ),
      ];
      let prev = 0;
      let chained = false;
      for (const n of figuresIn(window)) {
        const gap = window.slice(prev, n.index);
        if (!(chained ? CHAIN : ATTACHED).test(gap)) break;
        prev = n.index + n.raw.length;
        chained = true;
        // A whole number without a unit is a count or a rank more often than a reading: "Rwanda reserves 24 seats".
        if (!(n.decimals > 0 || n.percent)) continue;
        if (POINTS.test(window.slice(n.index)) || holds(n, own)) continue;
        const ownShares = names.filter((o) => (key.get(o) ?? o) === place).flatMap((o) => shares.get(o) ?? []);
        if (n.percent && isShare(n, ownShares)) continue;
        const next = found[i + 1];
        if (next && LEADS_TO_NEXT.test(text.slice(s.end + n.index + n.raw.length, next.start))) continue;
        const owner = names.find(
          (o) =>
            (key.get(o) ?? o) !== place &&
            referred.has(key.get(o) ?? o) &&
            holds(n, byName.get(o) ?? []) &&
            !pendingBefore(text, found, s, key.get(o) ?? o, key),
        );
        if (owner)
          return {
            path,
            name: s.name,
            figure: n.raw,
            owner: key.get(owner) ?? owner,
            own: [
              ...new Set(
                (byName.get(s.name) ?? []).filter(
                  (v) => !(Number.isInteger(v) && v >= 1700 && v <= 2100),
                ),
              ),
            ].sort((a, b) => a - b),
          };
      }
    }
  }
  return null;
}

/** Every string the beat module exports, with its path ("gestures[1].card[0]", "alt"). */
export function stringsOf(
  value: unknown,
  path = "",
): { path: string; text: string }[] {
  if (typeof value === "string")
    return value.trim() ? [{ path, text: value }] : [];
  if (Array.isArray(value))
    return value.flatMap((v, i) => stringsOf(v, `${path}[${i}]`));
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([k, v]) =>
      stringsOf(v, path ? `${path}.${k}` : k),
    );
  return [];
}

export function refusalLine(m: Misattribution, beat: string) {
  const values =
    m.own.length > 6 ? [...m.own.slice(0, 3), "…", ...m.own.slice(-3)] : m.own;
  return `REFUSED — ${m.path}: prints ${m.figure} after ${m.name}, but data.json holds ${m.figure} for ${m.owner}, not for ${m.name} (${m.name}'s values: ${values.join(", ")}). Read ${m.name}'s own row in beats/${beat}/beat.mjs (find it by its name or code), or name ${m.owner} if that is the place you meant.`;
}

export const BEAT_STRINGS = join(import.meta.dirname, "beat-strings.mjs");

const NAMED_ROWS = join(import.meta.dirname, "named-rows-preload.mjs");

export const STRINGS_MARK = "\u0000splash-beat-strings\u0000";

/** Every finite number the beat's drawn tables carry ("rows[3].value", "points[12].v"): what the kit can print. */
export function drawnValuesOf(beat: unknown): number[] {
  const out = new Set<number>();
  const walk = (v: unknown, path: string) => {
    if (typeof v === "number") {
      if (TABLE_PATH.test(path) && Number.isFinite(v)) out.add(v);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(beat, "");
  return [...out];
}

/** One element of a drawn table: its labels, its time when it carries one, and its numbers by field path. */
export type DrawnRow = { labels: string[]; time: string | null; fields: Record<string, number> };
const DRAWN_TIME = /^(t|year|month|date|period|time|day|week|quarter|x)$/i;

/** The beat's drawn rows ("rows[3]" = { name, value }, "points[12]" = { series, t, value }): what the kit computed. */
export function drawnRowsOf(beat: unknown): DrawnRow[] {
  const out: DrawnRow[] = [];
  if (!beat || typeof beat !== "object") return out;
  for (const [k, list] of Object.entries(beat)) {
    if (!TABLE_PATH.test(k) || !Array.isArray(list)) continue;
    for (const el of list) {
      if (!el || typeof el !== "object" || Array.isArray(el)) continue;
      const labels: string[] = [];
      const fields: Record<string, number> = {};
      let time: string | null = null;
      const walk = (v: unknown, path: string, top: boolean) => {
        const field = path.split(".").at(-1)!;
        if (typeof v === "string") {
          if (top && DRAWN_TIME.test(field) && /^\d{4}(-\d{2})?/.test(v)) time = v.slice(0, 7);
          else if (top) labels.push(v);
        } else if (typeof v === "number" && Number.isFinite(v)) {
          if (top && DRAWN_TIME.test(field) && Number.isInteger(v) && v >= 1700 && v <= 2100) time = String(v);
          else fields[path] = v;
        } else if (v && typeof v === "object" && !Array.isArray(v))
          for (const [kk, x] of Object.entries(v)) walk(x, `${path}.${kk}`, false);
      };
      for (const [f, v] of Object.entries(el)) walk(v, f, true);
      out.push({ labels, time, fields });
    }
  }
  return out;
}

type BeatRead = { texts: { path: string; text: string }[]; values: number[]; rows: DrawnRow[]; table: Table };

/** The strings a beat draws (its recorded staging over beat.mjs's own gestures), its drawn numbers and its data. */
async function readBeat(beatDir: string): Promise<BeatRead | null> {
  const data = join(beatDir, "data.json");
  const module = join(beatDir, "beat.mjs");
  if (!existsSync(data) || !existsSync(module)) return null;
  const p = Bun.spawn(["bun", "--preload", NAMED_ROWS, BEAT_STRINGS, module], { cwd: beatDir, stdout: "pipe", stderr: "ignore" });
  const out = await new Response(p.stdout).text();
  if ((await p.exited) !== 0) return null;
  try {
    const payload = out.slice(out.lastIndexOf(STRINGS_MARK) + STRINGS_MARK.length).trim();
    if (!out.includes(STRINGS_MARK)) return null;
    const { strings, values, rows } = JSON.parse(payload) as { strings: BeatRead["texts"]; values: number[]; rows: DrawnRow[] };
    let texts = strings;
    // A recorded staging is the one the kit draws; beat.mjs's own gestures are then not read.
    const staged = join(beatDir, "gestures.json");
    if (existsSync(staged))
      texts = [
        ...texts.filter((t) => !t.path.startsWith("gestures")),
        ...stringsOf(JSON.parse(readFileSync(staged, "utf8")), "gestures"),
      ];
    return { texts, values, rows: rows ?? [], table: JSON.parse(readFileSync(data, "utf8")) };
  } catch {
    return null;
  }
}

/** The refusal for the beat at beatDir when its words give a place another place's figure, else null. */
export async function attributionRefusal(beatDir: string, beat: string): Promise<string | null> {
  const read = await readBeat(beatDir);
  if (!read) return null;
  const m = misattributedFigure(read.texts, read.table);
  return m ? refusalLine(m, beat) : null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Render truth: every figure a beat prints, bound to the place AND the time it stands for, against data.json. The guard
// above checks only a figure within 40 characters after a name, against all of that place's years, so Indonesia's 2000
// value printed on its 2024 point passed (sealed5 cc-indonesia-rise, 12B), as did Haiti's 2000 value on a 2024 map
// (sealed5 cc-latam-map, Qwen) and California given Nevada's October figure (sealed5 us-nevada-spike, 12B).

export type TruthDefect = {
  kind: "misattributed" | "invented";
  path: string;
  text: string;
  figure: string;
  place?: string;
  time?: string;
  /** The values the bound reading holds; empty when data.json has no reading for that place at that time. */
  expected?: number[];
};

const MONTHS: Record<string, number> = {};
[
  ["january", "jan", "janvier", "janv", "enero", "ene", "januar", "janeiro"],
  ["february", "feb", "février", "fevrier", "févr", "fevr", "febrero", "februar", "fevereiro", "fev"],
  ["march", "mar", "mars", "marzo", "märz", "marz", "março", "marco"],
  ["april", "apr", "avril", "avr", "abril", "abr"],
  ["may", "mai", "mayo", "maio"],
  ["june", "jun", "juin", "junio", "juni", "junho"],
  ["july", "jul", "juillet", "juil", "julio", "juli", "julho"],
  ["august", "aug", "août", "aout", "agosto", "ago"],
  ["september", "sep", "sept", "septembre", "septiembre", "setembro", "set"],
  ["october", "oct", "octobre", "octubre", "oktober", "okt", "outubro", "out"],
  ["november", "nov", "novembre", "noviembre", "novembro"],
  ["december", "dec", "décembre", "decembre", "déc", "diciembre", "dic", "dezember", "dez", "dezembro"],
].forEach((names, i) => names.forEach((n) => (MONTHS[n] = i + 1)));
const MONTH_WORD = Object.keys(MONTHS).sort((a, b) => b.length - a.length).map(escape).join("|");
const TIME = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:(\\d{4})-(\\d{2})(?!\\d)|(${MONTH_WORD})\\.?\\s+(?:de\\s+)?(\\d{4})|(1[89]\\d\\d|20\\d\\d))(?![\\p{L}\\p{N}])`,
  "giu",
);

type TimeMention = { time: string; start: number; end: number };
function timesIn(text: string): TimeMention[] {
  return [...text.matchAll(TIME)].map((m) => {
    const time = m[1]
      ? `${m[1]}-${m[2]}`
      : m[3]
        ? `${m[4]}-${String(MONTHS[m[3].toLowerCase()]).padStart(2, "0")}`
        : m[5]!;
    return { time, start: m.index!, end: m.index! + m[0].length };
  });
}

// A reading's time covers a mention at the same or a finer grain: "2020" covers every month of 2020, and a month named
// against yearly data falls in its year.
const covers = (row: string, said: string) => row === said || row.startsWith(`${said}-`) || said.startsWith(`${row}-`);

const TIME_COLUMN = /^(year|month|date|period|time|day|week|quarter|année|annee|mois|année|jahr|año|ano)$/i;

/** Readings per place: (time, numbers), with every spelling of a row's place mapped to one head name. */
function readings(table: Table) {
  const columns = table.columns ?? [];
  const rows = (table.rows ?? []).filter(Array.isArray) as unknown[][];
  let tc = columns.findIndex((c) => c.type === "date" || TIME_COLUMN.test(c.name));
  if (tc < 0)
    tc = columns.findIndex((_, i) =>
      rows.length > 0 && rows.every((r) => Number.isInteger(r[i]) && (r[i] as number) >= 1700 && (r[i] as number) <= 2100),
    );
  const byPlace = new Map<string, { time: string | null; values: number[] }[]>();
  const key = new Map<string, string>();
  for (const row of rows) {
    const names = row.filter((v, i): v is string => i !== tc && typeof v === "string" && v.trim() !== "");
    const head = names[0];
    if (!head) continue;
    for (const n of names) if (!key.has(n)) key.set(n, head);
    const values = row.filter((v, i): v is number => i !== tc && typeof v === "number" && Number.isFinite(v));
    const time = tc >= 0 && row[tc] != null ? String(row[tc]) : null;
    const list = byPlace.get(key.get(head)!) ?? [];
    list.push({ time, values });
    byPlace.set(key.get(head)!, list);
  }
  const at = (place: string, time: string | null) =>
    (byPlace.get(place) ?? []).filter((r) => time === null || (r.time !== null && covers(r.time, time)));
  return { key, at, places: [...byPlace.keys()] };
}

type Figure = ReturnType<typeof figuresIn>[number];
const PROSE_SKIP = /(^|\.)(do|mark|marks(\[\d+\])?|key|code|id|unit|source|eyebrow|missingLabel|format|kind|type)$/;
// A preposition that hands a figure to the time written right after it: "6 per cent in 2000", "4.7 % en octobre 2026".
const TO_TIME = /^[\s\p{P}]*(%|per ?cent|pour ?cent|por ?ciento|points?|pp|pts)?[\s\p{P}]*(in|en|au|à|by|for|during|at|as of|im|em|no|na)?[\s\p{P}]*(the\s+month\s+of\s+|le mois d['’]\s*)?$/iu;
// A time that opens the clause sets it for the figures after it: "In 2024 only 6 per cent", "Oct 2026: 4.7 %".
const OPENS = /(^|[.!?;:,(]\s*|(?<![\p{L}])(in|en|by|as of|au|im|em)\s+)$/iu;

const derivations = (vs: number[]) => {
  const out: number[] = [];
  for (const a of vs)
    for (const b of vs) {
      if (a === b) continue;
      out.push(Math.abs(a - b), a + b, (a + b) / 2);
      if (b !== 0) out.push(a / b, ((a - b) / b) * 100);
    }
  return out;
};

// A change is a derived figure too: "gained 5.0 years", "+2.5", "fell to".
const CHANGE =
  /(?<![\p{L}])(gain(ed|s)?|gagné|gagne|gagnent|rose|risen|rise|fell|fallen|falls?|drop(ped|s)?|increase[ds]?|decrease[ds]?|grew|grown|hausse|baisse|recul\w*|progress\w*|augment\w*|chut\w*|perd\w*|lost|change[ds]?|évolution|variation)(?![\p{L}])/iu;
// A threshold is a bound, not a reading: "seven countries exceed 94 %", "plus de 50 %".
const THRESHOLD =
  /(?<![\p{L}])(dépasse\w*|depasse\w*|exceed\w*|surpass\w*|above|over|beyond|more than|less than|fewer than|under|below|at least|au moins|plus de|moins de|au-dessus de|au-delà de|sous|atteignent|reach(es)?|top|cross(es|ed|ing)?|franchi\w*|passe la barre de|passes the|threshold of|seuil de)\s*$|[<>≥≤]\s*$/iu;
// A comparison hands the figure to the other side: "Chad, against 0.2 per cent in…".
const NOT_OWNER = /(?<![\p{L}])(against|contre|versus|vs\.?|compared|par rapport|whereas|while|alors que|tandis)(?![\p{L}])/iu;
// An aggregate named as a superlative's frame is its scope, not the figure's owner: "the lowest rate in Europe, 0.98".
const SUPERLATIVE =
  /(?<![\p{L}])(highest|lowest|largest|smallest|most|least|best|worst|biggest|top|bottom|record|plus (haut|bas|élevée?|faible|fort)e?s?|le plus|la plus|les plus|le moins|la moins)(?![\p{L}])/iu;
const SCOPE_OF = /(much of|most of|all of|parts? of|across|throughout|une grande partie de|l['’]ensemble de|partout en)\s*(the\s+)?$/iu;
const IN_FRAME = /(?<![\p{L}])(in|en|of|dans|de|d['’]|du)\s*(the\s+|l['’]\s*)?$/iu;
// A place set up as the thing compared against ("ahead of Cuba", "au-dessus de l'Italie", "passed the United States")
// is not the owner of the figure that follows it.
const COMPARED =
  /(?<![\p{L}])(ahead of|behind|than|above|below|over|passed|overtook|overtakes|overtaking|surpass\w*|dépass\w*|devant|derrière|que|qu['’]|au-dessus de|en dessous de|celui de|celle de|ceux de|au-dessous de|against|contre|versus|vs\.?|compared (to|with))\s*(the\s+|l['’]\s*|le\s+|la\s+|les\s+)?$/iu;
// The data counts per thousand: a share written in per cent is the same reading a tenth as large.
const PER_MILLE = /per (1[,.]?000|thousand)|pour mille|‰|pour 1[  ]?000/i;
const GLOBAL = /(?<![\p{L}])(world('s)?|worldwide|global(ly)?|mondial\w*|du monde|planet)(?![\p{L}])/iu;
// Figures said in one breath ("10,6 % et 11,8 %", "2.25 vs 4.06") pair with the places in the order they were named.
const GROUPED = /^\s*(%|per ?cent|pour ?cent)?\s*,?\s*(and|et|y|und|e|vs\.?|versus|contre)?\s*$/iu;

/** Every figure the strings print that the reading it is bound to does not hold. */
export function truthDefects(
  texts: { path: string; text: string }[],
  table: Table,
  drawn: number[],
  drawnRows: DrawnRow[] = [],
): TruthDefect[] {
  const { key, at, places } = readings(table);
  const head = (n: string) => key.get(n) ?? n;
  // Aggregates are checked as places too: a figure written right after "World" is the World's.
  const names = [...key.keys()].filter((n) => !CODE.test(n));
  const pool = drawn.filter((v) => !(Number.isInteger(v) && v >= 1700 && v <= 2100));
  const anyValue = pool.length ? pool : places.flatMap((p) => at(p, null).flatMap((r) => r.values));

  // The kit draws what the beat computed (a share, a from/to pair), so a place's own drawn row is a true reading too, at
  // its time when the row carries one. A place drawn several times without a time (every year of a map in one list,
  // sealed5 cc-latam-map Qwen) gives no reading: which of them the words meant is not known.
  const drawnBy = new Map<string, DrawnRow[]>();
  for (const r of drawnRows) {
    const label = r.labels.find((l) => key.has(l.trim())) ?? r.labels.find((l) => spans(l, names).length);
    if (!label) continue;
    const p = key.has(label.trim()) ? head(label.trim()) : head(spans(label, names)[0]!.name);
    drawnBy.set(p, [...(drawnBy.get(p) ?? []), r]);
  }
  const drawnAt = (p: string, time: string | null) => {
    const rs = drawnBy.get(p) ?? [];
    if (rs.some((r) => r.time !== null)) return rs.filter((r) => time === null || (r.time !== null && covers(r.time, time))).flatMap((r) => Object.values(r.fields));
    return rs.length === 1 ? Object.values(rs[0]!.fields) : [];
  };
  const readingOf = (p: string, time: string | null) => [...at(p, time).flatMap((r) => r.values), ...drawnAt(p, time)];
  // The complement of a share is the same reading said the other way: "32.3 % for the other two" against 67.7.
  const worldHead = names.map(head).find((h) => /^(world|monde)$/i.test(h)) ?? null;
  const perMille = texts.some((t) => !TABLE_PATH.test(t.path) && PER_MILLE.test(t.text));
  const truthOf = (n: Figure, p: string, time: string | null) => {
    const vs = readingOf(p, time);
    if (perMille && n.percent && holds({ ...n, percent: false }, vs.map((v) => v / 10))) return true;
    // At its own scale only: 100 − 19 = 81 read as 0.81 would let "1 %" pass for a place at 19.
    const tolerance = 0.5 * 10 ** -n.decimals + 1e-9;
    return holds(n, vs) || (n.percent && vs.some((v) => v >= 0 && v <= 100 && Math.abs(n.value - (100 - v)) <= tolerance));
  };
  // A figure is checkable on its own only in the table's own measure: a share against a table of shares. Against raw
  // counts (TWh, people) a share is computed in beat.mjs and the words alone cannot tell a true one from an invented one
  // (847 kept beats, 2026-11-30: the gx sheets' energy and population tables), so there a figure is flagged only on
  // evidence that it belongs elsewhere: another year of the same place, or another place.
  const prose = texts.filter((t) => !TABLE_PATH.test(t.path) && !PROSE_SKIP.test(t.path));
  let beatPlacesMemo: string[] | null = null;
  const beatPlaces = () => (beatPlacesMemo ??= [...new Set(prose.flatMap((t) => spans(t.text, names).map((s) => head(s.name))))]);
  const allValues = places.flatMap((p) => at(p, null).flatMap((r) => r.values));
  const shareTable = allValues.length > 0 && allValues.every((v) => v >= 0 && v <= 100);
  const ownMeasure = (n: Figure) => n.percent && shareTable;
  const elsewhere = (n: Figure, p: string, time: string | null) =>
    !n.percent &&
    holds(n, [
      ...at(p, null).filter((r) => time !== null && r.time !== null && !covers(r.time, time)).flatMap((r) => r.values),
      ...places.filter((o) => o !== p).flatMap((o) => at(o, time).flatMap((r) => r.values)),
    ]);
  // A summary over the drawn rows (a mean, a total) is accepted when it is one, per field.
  const byField = new Map<string, number[]>();
  for (const r of drawnRows) for (const [f, v] of Object.entries(r.fields)) byField.set(f, [...(byField.get(f) ?? []), v]);
  const summaries = [...byField.values()].flatMap((vs) => {
    const sum = vs.reduce((a, b) => a + b, 0);
    const sorted = [...vs].sort((a, b) => a - b);
    return [sum, sum / vs.length, sorted[Math.floor((sorted.length - 1) / 2)]!, sorted[Math.ceil((sorted.length - 1) / 2)]!];
  });

  // A beat fixed to one time by its title ("In 2024 only 6 per cent…") reads every untimed figure at that time.
  const titleTimes = new Set(texts.filter((t) => /^(title|subtitle|dek|headline)\b/.test(t.path)).flatMap((t) => timesIn(t.text).map((m) => m.time)));
  const beatTime = titleTimes.size === 1 ? [...titleTimes][0]! : null;

  // A gesture's marks name its places and, as "2024 · Indonesia" or a bare "2014", the time its words stand at.
  const gestures = new Map<string, { places: Map<string, string | null>; time: string | null; times: Set<string> }>();
  for (const t of texts) {
    const g = t.path.match(/^(gestures\[\d+\])\.(mark|marks\[\d+\])$/)?.[1];
    if (!g) continue;
    const entry = gestures.get(g) ?? { places: new Map(), time: null, times: new Set<string>() };
    const times = timesIn(t.text);
    const whole = t.text.trim();
    const marked = key.has(whole) ? [head(whole)] : spans(t.text, names).map((s) => head(s.name));
    for (const p of marked) entry.places.set(p, times[0]?.time ?? null);
    if (!marked.length && times.length) entry.times.add(times[0]!.time);
    gestures.set(g, entry);
  }
  // Marks on two years ("2024", "2014") fix no one time: a figure falling back on them is true at either.
  for (const e of gestures.values()) if (e.times.size === 1) e.time = [...e.times][0]!;
  for (const e of gestures.values()) {
    const ts = new Set([...e.places.values()].filter(Boolean));
    if (!e.time && ts.size === 1) e.time = [...ts][0]!;
  }

  const out: TruthDefect[] = [];
  for (const { path, text } of texts) {
    if (TABLE_PATH.test(path) || PROSE_SKIP.test(path)) continue;
    const gesture = gestures.get(path.match(/^(gestures\[\d+\])/)?.[1] ?? "");
    const found = spans(text, names).filter((s) => {
      if (!AGGREGATE.test(head(s.name))) return true;
      const before = text.slice(0, s.start);
      const clause = before.slice(Math.max(0, ...[...before.matchAll(/[.!?;:,]/g)].map((m) => m.index! + 1)));
      return !(SCOPE_OF.test(before) || (IN_FRAME.test(before) && SUPERLATIVE.test(clause)));
    });
    const named = [...new Set([...found.map((s) => head(s.name)), ...(gesture?.places.keys() ?? [])])];
    const times = timesIn(text);
    const figures = figuresIn(text).filter((n) => n.decimals > 0 || n.percent || POINTS.test(text.slice(n.index)));
    let prev: { end: number; place: string | null; time: string | null } | null = null;
    // A time a figure already took ("15.6 per cent in 2005") does not open the clause for the figures after it.
    const spent = new Set<number>();
    const group: number[] = [];
    figures.forEach((n, i) => {
      const p = figures[i - 1];
      group[i] = p && GROUPED.test(text.slice(p.index + p.raw.length, n.index)) ? group[i - 1]! : i;
    });

    for (const [i, n] of figures.entries()) {
      const end = n.index + n.raw.length;
      const unit = text.slice(end).match(/^\s?(%|per ?cent|pour ?cent)/i)?.[0] ?? "";
      const figure = n.raw + unit;
      const sentenceStart = Math.max(0, ...[...text.slice(0, n.index).matchAll(/[.!?;](?=\s|$)/g)].map((m) => m.index! + 1));

      // Time: written right after the figure, else opening its clause, else the gesture's mark, else the beat's title.
      const after = times.find((m) => {
        if (m.start < end) return false;
        const g = text.slice(end, m.start);
        return !/[.!?;]/.test(g) && (TO_TIME.test(g) || /^\s+(?:\p{L}+\s+){1,4}(in|en|by)\s+$/u.test(g));
      });
      const before = times.filter((m) => !spent.has(m.start) && m.end <= n.index && m.start >= sentenceStart && OPENS.test(text.slice(sentenceStart, m.start))).at(-1);
      if (after) spent.add(after.start);
      const local = after?.time ?? before?.time ?? null;
      const members = figures.map((_, j) => j).filter((j) => group[j] === group[i]);
      const lastOfGroup = figures[members.at(-1)!]!;
      const groupParen = text.slice(lastOfGroup.index + lastOfGroup.raw.length).match(/^[^()\d]{0,12}\(([^)]*)\)/)?.[1];
      const groupStart = figures[members[0]!]!.index;
      const pairedWith = (list: string[]) => (list.length === members.length ? list[members.indexOf(i)]! : null);
      // A capitalised label the table does not know ("US: 38.9", "Reference: 0.2%") names an owner this check cannot read.
      const label = text.slice(Math.max(sentenceStart, prev?.end ?? 0), n.index).match(/(\p{Lu}[\p{L}.'’-]*)\s*[:(]\s*$/u);
      const labelKnown = label && found.some((s) => s.end === n.index - label[0].length + label[1]!.length);

      // Place: the name the figure stands right after, chained across "… to", a parenthesised list after it, the only
      // place the string refers to, else none.
      let bound: string[] = [];
      let attached = false;
      const last = found.filter((s) => s.end <= n.index).at(-1);
      const next = found.find((s) => s.start >= end);
      const gap = last ? text.slice(last.end, n.index) : "";
      const listedInGroup = groupParen ? [...new Set(spans(groupParen, names).map((s) => head(s.name)))] : [];
      const namedBefore = [...new Set(found.filter((s) => s.end <= groupStart && s.start >= sentenceStart).map((s) => head(s.name)))];
      // A member that names its own place ("versus 1.5% in Santa Catarina") breaks the pairing by order.
      const ownsPlace = members.some((j) => {
        const m = figures[j]!;
        const e = m.index + m.raw.length;
        const nx = found.find((f) => f.start >= e);
        return nx && LEADS_TO_NEXT.test(text.slice(e, nx.start));
      });
      const paired =
        members.length >= 2 ? (pairedWith(listedInGroup) ?? (listedInGroup.length || ownsPlace ? null : pairedWith(namedBefore))) : null;
      if (label && !labelKnown) {
        prev = { end, place: null, time: null };
        continue;
      } else if (
        worldHead &&
        /(?<![\p{L}])(world|global|worldwide|mondiale?|du monde)('s)?\s*(average|mean|level|rate|share|figure|moyenne|niveau|taux|part)?\s*(of|de|at|à|was|is|:|,)?\s*$/u.test(
          text.slice(sentenceStart, n.index),
        )
      ) {
        // "the world average of 62% in 2014": the aggregate written in lower case is still its owner.
        bound = [worldHead];
        attached = true;
      } else if (paired) {
        bound = [paired];
        attached = true;
      } else if (next && LEADS_TO_NEXT.test(text.slice(end, next.start)) && !COMPARED.test(text.slice(end, next.start))) {
        bound = [head(next.name)];
        attached = true;
      } else if (last && ATTACHED.test(gap) && !CUE.test(gap) && !NOT_OWNER.test(gap) && (/^\s*(['’]s|at|à|\(|,)?\s*$/iu.test(gap) || !COMPARED.test(text.slice(sentenceStart, last.start)))) {
        bound = [head(last.name)];
        attached = true;
      } else if (prev?.place && CHAIN.test(text.slice(prev.end, n.index).replace(TIME, " ").replace(/(?<![\p{L}])(in|en|au)(?![\p{L}])/giu, " "))) {
        bound = [prev.place];
        attached = true;
      } else {
        const paren = text.slice(end).match(/^[^()\d]{0,12}\(([^)]*)\)/)?.[1];
        const listed = paren ? spans(paren, names).map((s) => head(s.name)) : [];
        // Unattached, the figure is read against the places the gesture marks or the sentence named before it; a place
        // named only after it ("6 per cent of Haitians … Guatemala came next") is not its owner.
        // "1,64 … contre 1,20": the figure set against another belongs to a place other than that figure's own.
        const counter = !!prev && NOT_OWNER.test(text.slice(prev.end, n.index)) && !/[.!?;]/.test(text.slice(prev.end, n.index));
        const earlier = found
          .filter((s) => s.end <= n.index && s.start >= sentenceStart)
          .filter((s) => (counter ? head(s.name) !== prev!.place : !COMPARED.test(text.slice(sentenceStart, s.start))))
          .map((s) => head(s.name));
        const candidates = [...new Set([...(gesture?.places.keys() ?? []), ...earlier])];
        bound = listed.length ? [...new Set(listed)] : candidates;
        attached = listed.length > 0;
      }
      const fromPrev = prev ? text.slice(prev.end, n.index) : "";
      // "from 7.5% to 70.0%" with no date of its own: the second figure is some later reading of the same place.
      const anyTime = !after && !!prev && /^\s*(%|per ?cent|pour ?cent)?\s*(\p{L}+\s+){0,3}?(to|à|a|jusqu['’]à)\s*$/iu.test(fromPrev);
      // "reached 128.2 in 2023, against 112.4": the compared figure shares its partner's date.
      const partnerTime = !after && prev?.time && NOT_OWNER.test(fromPrev) && !/[.!?;]/.test(fromPrev) ? prev.time : null;
      const ownTime = partnerTime ?? local;
      prev = { end, place: attached && bound.length === 1 ? bound[0]! : null, time: ownTime };

      const timeFor = (p: string) => (anyTime ? null : (ownTime ?? gesture?.places.get(p) ?? gesture?.time ?? beatTime));
      const clause = text.slice(sentenceStart, n.index);
      const rest = text.slice(end).split(/[.!?;]/)[0] ?? "";
      // A figure dated in place ("rose from 6% in 2000 to 6% in 2024") is a reading, whatever verb carries it.
      const changed = !local && (n.sign !== "" || CHANGE.test(clause) || CHANGE.test(rest));
      const derived = changed || POINTS.test(text.slice(n.index)) || CUE.test(clause) || CUE.test(rest);
      if (!attached && THRESHOLD.test(text.slice(Math.max(sentenceStart, n.index - 30), n.index))) continue;
      // Derived from the places the string names: across them at their time, or, for a change, across one place's times.
      const derivable = () => {
        const sameTime = (named.length >= 2 ? named : beatPlaces()).flatMap((p) => readingOf(p, timeFor(p)));
        if (holds(n, derivations(sameTime))) return true;
        return changed && named.some((p) => holds(n, derivations([...new Set(readingOf(p, null))])));
      };

      if (!bound.length) {
        if (GLOBAL.test(text) && worldHead && truthOf(n, worldHead, timeFor(worldHead))) continue;
        if (perMille && n.percent && holds({ ...n, percent: false }, anyValue.map((v) => v / 10))) continue;
        if (!ownMeasure(n) || holds(n, anyValue) || (derived && (holds(n, summaries) || (named.length >= 1 && derivable())))) continue;
        out.push({ kind: "invented", path, text, figure });
        continue;
      }
      if (derived && derivable()) continue;
      // "versus 91.9 per cent globally", "91.9 per cent of the world's people": the figure's own words name the world.
      if (!attached && worldHead && GLOBAL.test(rest.slice(0, 40)) && truthOf(n, worldHead, timeFor(worldHead))) continue;
      if (!attached && bound.length > 1) {
        if (!ownMeasure(n) || bound.some((p) => truthOf(n, p, timeFor(p)))) continue;
        out.push({ kind: "invented", path, text, figure });
        continue;
      }
      const markTimes = (p: string) =>
        !anyTime && !ownTime && !gesture?.places.get(p) && (gesture?.times.size ?? 0) > 1 ? [...gesture!.times] : [];
      for (const p of bound) {
        const marked = markTimes(p).filter((t) => readingOf(p, t).length);
        if (marked.length) {
          if (marked.some((t) => truthOf(n, p, t)) || !(ownMeasure(n) || marked.some((t) => elsewhere(n, p, t)))) continue;
          const own = marked.flatMap((t) => at(p, t).flatMap((r) => r.values));
          out.push({ kind: "misattributed", path, text, figure, place: p, time: marked.join(" / "), expected: [...new Set(own)].sort((a, b) => a - b) });
          continue;
        }
        const time = timeFor(p);
        const own = at(p, time).flatMap((r) => r.values);
        // No reading for that place at that time (the data stops in 2023, the place is drawn but not in data.json): unknown.
        if (!readingOf(p, time).length) continue;
        if (truthOf(n, p, time) || !(ownMeasure(n) || elsewhere(n, p, time))) continue;
        out.push({ kind: "misattributed", path, text, figure, place: p, ...(time ? { time } : {}), expected: [...new Set(own)].sort((a, b) => a - b) });
      }
    }
  }
  return out;
}

/** Every figure the beat at beatDir prints that is not true for the place and time it is bound to. */
export async function renderTruth(beatDir: string): Promise<TruthDefect[]> {
  return (await renderTruthRead(beatDir)) ?? [];
}

/** As renderTruth, but null when the beat cannot be read (no data.json or beat.mjs, or beat.mjs fails): unchecked, not clean. */
export async function renderTruthRead(beatDir: string): Promise<TruthDefect[] | null> {
  const read = await readBeat(beatDir);
  return read ? truthDefects(read.texts, read.table, read.values, read.rows) : null;
}

/** The places a text names, each as its table's head spelling ("Soudan du Sud", "SSD" → "South Sudan"). */
export function placesNamed(text: string, table: Table): string[] {
  const { key } = readings(table);
  return [...new Set(spans(text, [...key.keys()]).map((s) => key.get(s.name)!))];
}

/** The numbers the table holds for one place at one time (a month, a year); empty where it holds none. */
export function valuesAt(table: Table): (place: string, time: string) => number[] {
  const { at } = readings(table);
  return (place, time) => at(place, time).flatMap((r) => r.values);
}
