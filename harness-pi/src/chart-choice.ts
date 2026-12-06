// The chart-type choice split the way the 2026-11-16 probes measured it (eval/RESULTS.md, "Chart-type choice:
// code or a narrow model?"): the journalist names a coarse family, the student makes ONE narrow decision — what
// the reader must see, among the family's 2–5 needs — and code ranks that need's table rows. A free pick among 20
// intents scored 13–39 %; the need inside a family 70–77 %; the type step model ≈ code, so code keeps it.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface TableRow {
  name: string;
  use: string;
  not: string;
}
export interface Need {
  title: string;
  rows: TableRow[];
}

const CHOICE = join(
  import.meta.dir,
  "../../skills/storyboard/references/chart-choice.md",
);

/** The 20 needs of chart-choice.md, in file order, each with its ranked table. */
export function readNeeds(md = readFileSync(CHOICE, "utf8")): Need[] {
  return md
    .split(/^## Intent: /m)
    .slice(1)
    .map((block) => ({
      title: block.split("\n")[0].trim(),
      rows: [
        ...block.matchAll(
          /^\| \d+ \| \[([^\]]+)\]\([^)]*\) \| (.*?) \| (.*?) \|\s*$/gm,
        ),
      ].map((m) => ({ name: m[1], use: m[2], not: m[3] })),
    }));
}

/** The seven families the journalist answers, each the 1-based needs it holds (the hier-probe's grouping). */
export const FAMILIES: Record<string, number[]> = {
  "comparison between categories": [1, 2, 3, 12, 13],
  "change over time": [4, 5, 6, 7, 8],
  distribution: [9, 10],
  "relationship between measures": [7, 11],
  "part-to-whole": [14, 15],
  "sequence or flow": [16, 20],
  location: [17, 18, 19, 20],
};

export const FAMILY_QUESTION =
  "Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?";

/** Lowercase, accents and punctuation stripped: "Évolution dans le temps." → "evolution dans le temps". */
const plain = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** The seven families numbered from 1, as the student is shown them. */
export const FAMILY_MENU = Object.keys(FAMILIES).map((f, i) => `${i + 1}. ${f}`).join("; ");

// Code reads only a family's own name. Word lists tuned on 114 free answers (eval/choice/family-answers.json) read
// 8 of 42 held-out answers right and 4 wrong (family-holdout.json); the students, shown the seven families
// numbered, read 39 (Qwen3.5-9B) and 37 (Gemma 12B) — so any other answer is the student's narrow decision.
/** The family the journalist's words name exactly, or undefined. A map slot is always location. */
export function familyFor(words: string, medium = "chart"): string | undefined {
  if (medium === "map") return "location";
  return Object.keys(FAMILIES).find((f) => plain(f) === plain(words));
}

/** The student's reading of the journalist's answer: a number of FAMILY_MENU (0 = none), or a family's name. */
export function familyByNumber(pick: string | number): string | undefined {
  const n = Number(String(pick).trim().replace(/[.)]$/, ""));
  if (Number.isInteger(n)) return Object.keys(FAMILIES)[n - 1];
  // The student's pick may carry the family among other words: "Distribution, station by station" (sealed6-gr-summer-
  // maxima run 9, 12B) was refused as naming none, six times. Exactly one family named is the student's reading.
  const words = ` ${plain(String(pick))} `;
  const named = Object.keys(FAMILIES).filter((f) => words.includes(` ${plain(f)} `));
  return familyFor(String(pick)) ?? (named.length === 1 ? named[0] : undefined);
}

/** The family's needs, numbered from 1 as the student sees them. */
export function needsFor(
  family: string,
  needs = readNeeds(),
): { n: number; need: Need }[] {
  return (FAMILIES[family] ?? []).map((i, k) => ({
    n: k + 1,
    need: needs[i - 1],
  }));
}

export function needMenu(family: string, needs = readNeeds()): string {
  return needsFor(family, needs)
    .map(({ n, need }) => `${n}. ${need.title}`)
    .join("; ");
}

/** The student's pick — a number, or the need's own words — resolved to one need of the family. */
export function resolveNeed(
  family: string,
  pick: string | number,
  needs = readNeeds(),
): Need | undefined {
  const list = needsFor(family, needs);
  const n = Number(String(pick).trim().replace(/^#/, "").replace(/[.)]$/, ""));
  if (Number.isInteger(n)) return list.find((x) => x.n === n)?.need;
  const p = String(pick)
    .toLowerCase()
    .replace(/^\d+[.)]\s*/, "")
    .trim();
  // The whole menu pasted back (the 12B, r8 2026-11-20) names every need and decides none.
  if (list.filter(({ need }) => p.includes(need.title.toLowerCase())).length > 1) return undefined;
  const exact = list.find(
    ({ need }) =>
      need.title.toLowerCase() === p ||
      need.title.toLowerCase().includes(p) ||
      p.includes(need.title.toLowerCase()),
  )?.need;
  if (exact) return exact;
  // A sentence about the story (the 12B, stress-p 2026-11-20): the need whose title shares the most word stems
  // with it. Ties go to the earlier need, the family's more general case; no shared stem names no need.
  const stems = (s: string) =>
    new Set(plain(s).split(/[^a-z]+/).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 5)));
  const said = stems(p);
  const scored = list.map(({ need }) => ({ need, hits: [...stems(need.title)].filter((w) => said.has(w)).length }));
  const best = Math.max(0, ...scored.map((x) => x.hits));
  return best > 0 ? scored.find((x) => x.hits === best)?.need : undefined;
}

/**
 * The one need whose title holds every word of the journalist's answer ("show before and after" in "compare before
 * and after"), with the family that holds it and its number there; undefined when the answer is a family's own name,
 * says anything the title does not, or fits two needs. A free answer stays the student's narrow decision.
 */
export function needNamedBy(
  words: string,
  needs = readNeeds(),
): { family: string; n: number; need: Need } | undefined {
  if (familyFor(words)) return undefined;
  const said = stemsOf(words);
  if (said.size < 2) return undefined;
  const hits = needs.flatMap((need, i) => {
    const title = stemsOf(need.title);
    if (![...said].every((w) => title.has(w))) return [];
    const family = Object.keys(FAMILIES).find((f) => FAMILIES[f].includes(i + 1));
    return family ? [{ family, n: FAMILIES[family].indexOf(i + 1) + 1, need }] : [];
  });
  return hits.length === 1 ? hits[0] : undefined;
}

const stemsOf = (s: string) =>
  new Set(plain(s).split(/[^a-z]+/).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 5)));

const STOP = new Set(["show", "what", "that", "this", "with", "from", "they", "their", "reader", "must", "values", "value",
  // Quantifiers say how many, not which need: "several countries" is no "several series" (sealed2-wp-half-seats).
  "several", "exactly", "many", "some"]);
