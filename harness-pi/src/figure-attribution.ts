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
const POINTS = /^\S+\s*(percentage\s+|de\s+)?(points?|pp|pts)(?![\p{L}])/iu;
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
  return { byName, key, aggregate };
}

function spans(text: string, names: string[]) {
  const hay = foldKeep(text);
  const out: { name: string; start: number; end: number }[] = [];
  for (const name of names) {
    const spellings = CODE.test(name)
      ? [name]
      : [name, ...localNames(name), ...placeNamesOf(name)];
    for (const s of new Set(spellings)) {
      const words = foldKeep(s)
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
    [v, v * 100, v / 100, ...(n.exp ? [v / 10 ** n.exp] : [])].some(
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
  const { byName, key, aggregate } = entities(table);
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

/** The refusal for the beat at beatDir when its words give a place another place's figure, else null. */
export async function attributionRefusal(beatDir: string, beat: string): Promise<string | null> {
  const data = join(beatDir, "data.json");
  const module = join(beatDir, "beat.mjs");
  if (!existsSync(data) || !existsSync(module)) return null;
  const p = Bun.spawn(["bun", "--preload", NAMED_ROWS, BEAT_STRINGS, module], { cwd: beatDir, stdout: "pipe", stderr: "ignore" });
  const out = await new Response(p.stdout).text();
  if ((await p.exited) !== 0) return null;
  try {
    let texts: { path: string; text: string }[] = JSON.parse(out);
    // A recorded staging is the one the kit draws; beat.mjs's own gestures are then not read.
    const staged = join(beatDir, "gestures.json");
    if (existsSync(staged))
      texts = [
        ...texts.filter((t) => !t.path.startsWith("gestures")),
        ...stringsOf(JSON.parse(readFileSync(staged, "utf8")), "gestures"),
      ];
    const m = misattributedFigure(texts, JSON.parse(readFileSync(data, "utf8")));
    return m ? refusalLine(m, beat) : null;
  } catch {
    return null;
  }
}
