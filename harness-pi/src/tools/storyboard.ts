// STORYBOARD.md written through typed tools, one per answer the exchange collects, so the model
// never writes the file and cannot claim a record it did not make. On the 12B the storyboard step
// ran the exchange well but recorded nothing ("I have recorded the takeaway" with no write behind
// it) and filled the journalist's hand itself. The rule that stops both lives here, not in a prompt:
// a journalist field is recorded only if the value is the journalist's own words, or a proposal the
// model made in its previous turn that the journalist then accepted — which is exactly what the
// exchange allows when the answer was "I don't know" (references/exchange.md).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import {
  mutateStoryboard,
  writeStoryboardAtomic,
} from "../../../skills/storyboard/scripts/storyboard.mjs";
import { stepText } from "../storyboard-text.ts";
import { recordSurveyedSubjects } from "../../../skills/deliver/scripts/other-subjects.mjs";
import {
  confirmFormatReachable,
  groundingScalar,
  formatCandidateRows,
  resolveGrounding,
  typeSurvey,
} from "../../../skills/storyboard/scripts/propose.mjs";
import { treatmentNames } from "../../../skills/storyboard/scripts/producer-gate.mjs";
import { asId, CLOSED_FIELDS, closedCode, isAffirmative, languageNamed, namesCode } from "../closed-answers.ts";
import {
  checkStoryboard,
  parseStoryboard,
  RECORDED_CLAIM_SHAPES,
  recordedClaimGaps,
  SIZED_FORMATS,
} from "../../../skills/splash/scripts/gate-contract.mjs";
import { storyStatistics } from "../grouped-readings.ts";
import { adapterFor } from "../adapters.ts";
import { offMapPlaces } from "../map-coverage.ts";
import {
  FAMILY_MENU,
  FAMILY_QUESTION,
  familyByNumber,
  familyFor,
  needNamedBy,
  needMenu,
  needsFor,
  readNeeds,
  resolveNeed,
} from "../chart-choice.ts";
import type { Bases } from "./fs.ts";

/** What the journalist and the model last said, kept by the driver. */
export interface Dialogue {
  lastJournalist: string;
  /** The model's text in the turn the journalist was answering. */
  lastProposal: string;
  /** Every earlier exchange of this session: the 12B often records an answer a turn late. */
  history?: { proposal: string; answer: string }[];
}

const HAND = [
  "subject",
  "comparison",
  "limits",
  "placement",
  "credit",
  "effectiveDate",
] as const;
const JOURNALIST_SLOT_FIELDS = [
  "medium",
  "format",
  "size",
  "intent",
  "chosen",
  "producer",
] as const;
const MODEL_SLOT_FIELDS = ["proves"] as const;
const AFFIRMATIVE =
  /^(yes|yep|ok|okay|sure|fine|agreed|that works|go with (that|it)|oui|d'accord|ça marche|parfait|ja|sì|sim)\b/i;
/** Assent in the journalist's language: "Yes.", "Oui.", "Tak, zatwierdzone.", "Ναι.". */
const affirms = (answer: string) => AFFIRMATIVE.test(answer.trim()) || isAffirmative(answer);

/** Each claim shape as a journalist may name it, in the languages a sheet or newsroom has used. */
const SHAPE_WORDS: Record<string, RegExp> = {
  none: /\b(none|neither|no shape|aucune|aucun|ni l['’]une|keine|keiner|ninguna|ninguno|nenhuma|nenhum|nessuna|nessuno|geen|żadna)\b/i,
  comparison:
    /\b(comparison|compar[ae]ison|vergleich|comparaci[oó]n|compara[cç][aã]o|confronto)\b/i,
  maximum:
    /\b(maximum|max|massimo|m[aá]ximo|le plus haut|la plus haute|highest|largest)\b/i,
  minimum:
    /\b(minimum|min|minimo|m[ií]nimo|le plus bas|la plus basse|lowest|smallest)\b/i,
  total: /\b(total|sum|somme|summe|totale|suma|soma)\b/i,
};

/** "A divided by B", "A / B" or "A per B", with A and B columns of the data: the first such pair an answer names. */
export function ratioNamed(
  answers: (string | undefined)[],
  columns: string[],
): string | undefined {
  const names = columns
    .filter(Boolean)
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  if (!names) return undefined;
  const pair = new RegExp(
    `(?<![\\p{L}\\p{N}_])(${names})\\s*(?:divided by|/|per)\\s*(${names})(?![\\p{L}\\p{N}_])`,
    "u",
  );
  for (const a of answers) {
    const m = (a ?? "").match(pair);
    if (m && m[1] !== m[2]) return `${m[1]} / ${m[2]}`;
  }
  return undefined;
}

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2);

function overlap(value: string, source: string): number {
  const v = words(value);
  if (v.length === 0) return 0;
  const s = new Set(words(source));
  return v.filter((w) => s.has(w)).length / v.length;
}

/** The questions a turn puts to the journalist, without the words around them; the whole turn when it asks none. */
function questionsIn(said: string): string {
  const asked = said.split(/(?<=[?!.;:])\s+|\n+/).filter((x) => /\?["'”»)*_]*$/.test(x.trim()));
  return asked.length ? asked.join(" ") : said;
}

/** The exchange's own question for each field of the journalist's hand (references/exchange.md). */
const FIELD_QUESTIONS: Record<string, string> = {
  takeaway:
    "In one sentence, in your own words, what should the reader keep from this graphic?",
  subject: "In this data, who is the subject of your piece?",
  comparison:
    "What does the reader compare it to — last year, the average, the announced target, the next town?",
  limits: "What does this data NOT let you conclude?",
  placement: "Where should we position this graphic?",
  credit:
    "Who does this data come from, how do you credit them, and as of what date?",
};

/**
 * The recorded fields a turn asks the journalist again, when every question in it is one of those: a turn that also
 * asks an open field goes through. sealed2-fr-korea-lowest rerun l (12B, 2026-11-25): resumed with "Already recorded,
 * do not ask again: subject, comparison", the 12B asked both again.
 */
export function askedAgain(
  said: string,
  meta: Record<string, unknown>,
): string[] {
  const questions = {
    ...FIELD_QUESTIONS,
    language: "In which language is this piece published?",
  };
  const asked = said.split(/(?<=\?)/).filter((q) => q.trim().endsWith("?"));
  if (asked.length === 0) return [];
  const fields: string[] = [];
  for (const q of asked) {
    const field = Object.keys(questions).find(
      (f) =>
        overlap(q, questions[f as keyof typeof questions]) >= 0.7 &&
        overlap(questions[f as keyof typeof questions], q) >= 0.5,
    );
    if (!field || meta[field] === undefined || meta[field] === "") return [];
    if (!fields.includes(field)) fields.push(field);
  }
  return fields;
}

// A slot's question, named in a refusal so the harness asks it when the student does not: the 12B recorded "static"
// after "A chart." six times over two sessions (sealed5-br-northeast-top rerun, 2026-11-30). Not in FIELD_QUESTIONS,
// which reads the frontmatter fields a prose question asks.
const SLOT_QUESTIONS: Record<string, string> = {
  medium: "Should this be a chart, a map or an image?",
  format: "Static, interactive web, video or scrollytelling?",
  intent: FAMILY_QUESTION,
};

/**
 * Marks a refusal the per-slot rule wrote (plan U11, KTD6): the conversation asks its question on first sight, where an
 * unmarked hand-over waits for a second.
 */
export const SLOT_RULE_MARK = "[slot rule]";
/** Refusals of one field on one slot before the rule hands the question over. */
const SLOT_RULE_AT = 2;

/** Throws unless the journalist said it, or said yes to the model having proposed it. */
export function assertJournalistOwns(
  field: string,
  value: string,
  d: Dialogue,
  { acceptProposal = true } = {},
) {
  const exchanges = [
    { proposal: d.lastProposal, answer: d.lastJournalist },
    ...(d.history ?? []),
  ];
  // An intent is a few words and one of them carries it: two words of three let "Comparison between places" be
  // recorded as "Comparison between categories", another family (sealed2-fr-europe-lowest, the 12B, 2026-11-24).
  // A takeaway is recorded word for word: at 0.6, a desk-rewritten sentence with a clause the journalist never wrote
  // closed G1 (sealed2-fr-europe-lowest run 8, Qwen, 2026-11-25).
  const enough = field === "intent" ? 1 : field === "takeaway" ? 0.9 : 0.6;
  for (const { proposal, answer } of exchanges) {
    if (overlap(value, answer) >= enough) return;
    // A closed field's code is the journalist's when their words, in any language, name that code ("Wideo." → video).
    if (CLOSED_FIELDS.includes(field) && closedCode(field, value) && closedCode(field, answer) === closedCode(field, value))
      return;
    if (
      acceptProposal &&
      affirms(answer) &&
      overlap(value, proposal) >= enough
    )
      return;
  }
  // The journalist's answer is inside the value, with the model's own additions around it.
  const contained =
    field === "chosen"
      ? undefined
      : exchanges.find(
          ({ answer }) =>
            words(answer).length >= 2 && overlap(answer, value) >= 0.8,
        );
  if (contained)
    throw new Error(
      `record ${field} in the journalist's words exactly, without additions: ${JSON.stringify(contained.answer.trim())}`,
    );
  if (acceptProposal && overlap(value, d.lastProposal) >= 0.6)
    throw new Error(
      `the journalist did not accept your proposed ${field} as you wrote it. Their last answer was ${JSON.stringify(d.lastJournalist.slice(0, 120))}: if that answers the ${field}, record exactly those words; if it answers another question, ask the journalist "Shall I record ${field}: ${value.replaceAll('"', "'")}?" and end your turn.`,
    );
  const question = FIELD_QUESTIONS[field] ?? SLOT_QUESTIONS[field];
  if (question)
    throw new Error(
      `${field} must be the journalist's own words. Their last message was ${JSON.stringify(d.lastJournalist.slice(0, 160))}: if that answers the ${field}, record it exactly as they wrote it — no rewording, no translation; if it does not, ask the journalist "${question}" and end your turn`,
    );
  throw new Error(
    `${field} must be the journalist's own answer, or a proposal you made that they accepted. Their last message was: ${JSON.stringify(d.lastJournalist.slice(0, 200))}. If that message answers this field, record it in their own words, not a rewording; otherwise ask them, end your turn, and record what they say.`,
  );
}

const shownIncludes = (shown: unknown, value: string) =>
  Array.isArray(shown) && shown.includes(value);

/** The shown candidates a text names, by their name before any parenthesis ("Dumbbell" for "Dumbbell (range plot)"). */
export function candidatesNamed(text: string, shown: string[]): string[] {
  const head = (c: string) =>
    c
      .replace(/\s*\(.*$/, "")
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return shown.filter(
    (c) => head(c) && new RegExp(`\\b${head(c)}`, "i").test(text),
  );
}

/** "A, B" or a JSON array the model wrote as a string → the candidate names. */
export function candidateList(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed))
      return parsed.map((c) => String(c).trim()).filter(Boolean);
  } catch {}
  return value
    .split(",")
    .map((c) =>
      c
        .trim()
        .replace(/^[\["']+|[\]"']+$/g, "")
        .trim(),
    )
    .filter(Boolean);
}

/** "Bar Chart" → "Bar and column": the type-survey row a spelling names, for the slot's medium. */
export function canonicalTreatment(spelling: string, medium = "chart"): string {
  const rows = typeSurvey().filter(
    (r: { medium: string }) => r.medium === medium,
  );
  const asked = new Set(treatmentNames(spelling));
  const hits = rows.filter((r: { type: string }) =>
    treatmentNames(r.type).some((n: string) => asked.has(n)),
  );
  if (!hits.length)
    throw new Error(
      `${JSON.stringify(spelling)} is not a ${medium} type of the catalogue. Use one of: ${rows.map((r: { type: string }) => r.type).join(", ")}`,
    );
  return hits[0].type;
}

function sameTreatment(a: string, b: string, medium: string): boolean {
  try {
    return canonicalTreatment(a, medium) === canonicalTreatment(b, medium);
  } catch {
    return false;
  }
}

/** The numbers a sentence states, years left out. */
export function statedValues(sentence: string): string[] {
  return [...sentence.matchAll(/(?<![\d.,])\d+(?:[.,]\d+)?(?![\d])/g)]
    .map((m) => m[0])
    .filter(
      (n) => !(/^\d{4}$/.test(n) && Number(n) >= 1800 && Number(n) <= 2100),
    );
}

/** A value read per something — a rate, a share, a ratio — by the takeaway's words or a measure column's name. */
export function isRate(
  takeaway: string,
  profile: { columns?: { name: string; type: string }[] },
): boolean {
  if (
    /\brates?\b|\bper\b|%|\bpercent|\bshares?\b|\bratios?\b|\btaux\b|\bpar (?:habitant|femme|personne|enfant)/i.test(
      takeaway,
    )
  )
    return true;
  return (profile.columns ?? []).some(
    (c) =>
      c.type === "number" &&
      /rate|ratio|share|pct|percent|per_|_per\b|taux/i.test(c.name),
  );
}

/** The need is the student's one decision (chart-choice redesign, item 19); the journalist answered the family already. */
const NEED_IS_YOURS =
  "the need is yours to give, read from the confirmed takeaway: do not ask the journalist";

const HAND_GAP = /^(subject|comparison|limits|placement|credit) is missing$/;

/**
 * A hand gap whose question the last turn asked and the journalist answered: the answer is in hand, so the model is told
 * to record it rather than to ask. sealed2-fr-europe-lowest run 10 (Qwen3.5-9B, 2026-11-25) re-read the article after the
 * placement answer, twice, and never recorded it.
 */
function answeredGaps(gaps: string[], dialogue: Dialogue): string[] {
  const answer = (dialogue.lastJournalist ?? "").trim();
  // Only the question the turn asked best: run 12 put the subject answer forward as limits, the two questions sharing
  // "what", "this", "data", "you".
  const score = (f: string) =>
    overlap(FIELD_QUESTIONS[f], questionsIn(dialogue.lastProposal ?? ""));
  const asked = Object.keys(FIELD_QUESTIONS).reduce((a, b) =>
    score(b) > score(a) ? b : a,
  );
  const answered = (g: string) => {
    const field = g.match(HAND_GAP)?.[1];
    return field && answer && field === asked && score(field) >= 0.5
      ? field
      : null;
  };
  const now = gaps
    .filter((g) => answered(g))
    .map((g) => {
      const field = answered(g)!;
      return `${field} is missing — the journalist just answered it (${JSON.stringify(answer)}): record_hand ${field} with their words now, before anything else`;
    });
  return [...now, ...gaps.filter((g) => !answered(g))];
}

/** Splash's gap messages, with the ones the harness computes pointed at the tool that fills them. */
export function gapsForModel(gaps: string[]): string[] {
  // A gap another record fills is noise while that record is open: stress-p (Qwen3.5-9B, 2026-11-13) read
  // "interaction is missing" first and re-asked format and intent six times instead of showing the candidates.
  const derived = (g: string) => {
    const slot = g.split(":")[0];
    return (
      (/interaction is missing/.test(g) &&
        gaps.some(
          (o) => o.startsWith(`${slot}:`) && /nothing chosen/.test(o),
        )) ||
      (/never confirmed reachable/.test(g) &&
        gaps.some(
          (o) => o.startsWith(`${slot}:`) && /format is missing/.test(o),
        ))
    );
  };
  return gaps
    .filter((g) => !derived(g))
    .map((g) =>
      /^grounding is missing/.test(g)
        ? "grounding is missing — record_takeaway computes it when you record the journalist's takeaway"
        : /^language is missing/.test(g)
          ? `language is missing — ask the journalist "In which language is this piece published?", end your turn, then call record_language with the two-letter code of their answer (fr, de, en…)`
          : /^effectiveDate is missing/.test(g)
            ? `effectiveDate is missing — ask the journalist "What date is the data as of?", end your turn, then record_hand effectiveDate with the date they wrote`
            : HAND_GAP.test(g) && FIELD_QUESTIONS[g.split(" ")[0]]
              ? `${g.split(" ")[0]} is missing — ask the journalist "${FIELD_QUESTIONS[g.split(" ")[0]]}", end your turn, then record_hand ${g.split(" ")[0]} with their words`
              : /interaction is missing/.test(g)
                ? `${g.split(":")[0]}: interaction is missing — record_slot chosen records it from the journalist's choice`
                : /proves is missing/.test(g)
                  ? `${g.split(":")[0]}: proves is missing — it is filled from the takeaway once that is recorded`
                  : /format is missing/.test(g)
                    ? `${g.split(":")[0]}: format is missing — ask the journalist "Static, interactive web, video or scrollytelling?", then record_slot ${g.split(":")[0].replace("slot ", "")} format with their answer. Offer all four and never tell the journalist a format is unavailable: there is no propose_formats tool, and record_slot answers whether their format can be drawn`
                    : /never confirmed reachable/.test(g)
                      ? `${g.split(":")[0]}: reachable is filled by record_slot format`
                      : /size is missing/.test(g)
                        ? `${g.split(":")[0]}: size is missing — ask the journalist "Landscape, square or portrait?", then record_slot ${g.split(":")[0].replace("slot ", "")} size`
                        : /no narrow intent was named/.test(g)
                          ? `${g.split(":")[0]}: intent is missing — ask the journalist "${FAMILY_QUESTION}", then record_slot ${g.split(":")[0].replace("slot ", "")} intent`
                          : /nothing chosen/.test(g)
                            ? `${g.split(":")[0]}: no treatment chosen — call show_candidates, show its menu as it returns, then record_slot ${g.split(":")[0].replace("slot ", "")} chosen with the journalist's pick`
                            : /^no slot/.test(g)
                              ? `no slot yet — survey what this data could show, then ask the journalist "Should this be a chart, a map or an image?" and record their answer with record_slot 1 medium`
                              : /custom or Datawrapper was never chosen/.test(g)
                                ? `${g.split(":")[0]}: producer is missing — its Datawrapper eligibility is already checked, read nothing: ask the journalist "Custom or Datawrapper?", then record their answer with record_slot ${g.split(":")[0].replace("slot ", "")} producer (custom or datawrapper)`
                                : g,
    );
}

/** The "no treatment chosen" gap of a slot whose intent names a family, with that family's needs numbered. */
export function withNeedMenu(
  gap: string,
  slots: { id: unknown; intent?: unknown; medium?: unknown }[],
  read: Map<string, string> = new Map(),
): string {
  const m = gap.match(/^slot (\S+): no treatment chosen/);
  const slot = m && slots.find((s) => String(s.id) === m[1]);
  const family = slot?.intent
    ? (familyFor(String(slot.intent), String(slot.medium ?? "chart")) ??
      read.get(m![1]))
    : undefined;
  if (slot?.intent && !family)
    return `slot ${m![1]}: no treatment chosen — the journalist answered ${JSON.stringify(slot.intent)}: call show_candidates with family = the number of the family that answer names (${FAMILY_MENU}; 0 if it names none), then with need`;
  return family
    ? `slot ${m![1]}: no treatment chosen — call show_candidates with need = the number of what the reader must see (${needMenu(family)}): ${NEED_IS_YOURS}; show its menu as it returns, then record_slot ${m![1]} chosen with the journalist's pick`
    : gap;
}

/** The drawable types with what each is for, in the catalogue's words: what the model can offer. */
const LOCAL_MENU = (format = "static", medium = "chart") =>
  typeSurvey()
    .filter(
      (r: { medium: string; type: string }) =>
        r.medium === medium && adapterFor(r.type, format),
    )
    .map((r: { type: string; purpose: string }) => `${r.type} (${r.purpose})`)
    .join("; ");

/** Every month name, long and short, in the stories' languages, to its number: "juillet", "févr", "März", "julio". */
const MONTHS = new Map<string, number>(
  ["en", "fr", "de", "es", "it", "pt", "nl"]
    .flatMap((lang) =>
      Array.from({ length: 12 }, (_, i) =>
        (["long", "short"] as const).map(
          (month) =>
            [
              new Date(Date.UTC(2026, i, 15))
                .toLocaleString(lang, { month, timeZone: "UTC" })
                .toLowerCase()
                .replace(/\.$/, ""),
              i + 1,
            ] as [string, number],
        ),
      ).flat(),
    )
    .concat([["sept", 9]]),
);

/** Every date written in `text` as ISO: 2026-08-21, 7 July 2026, July 7, 2026, 1er août 2025, 4. März 2026, 27 de julio de
 *  2026. sealed4-el-bangladesh-nigeria (both students, 2026-11-29): English months only, so "mis à jour le 27 juillet
 *  2026" was no day, and the credit's compilation year "(2026)" became the as-of, printed "données de 2026". */
export function isoDates(text: string): string[] {
  const out: string[] = [];
  const pad = (n: number) => String(n).padStart(2, "0");
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g))
    out.push(`${m[1]}-${m[2]}-${m[3]}`);
  const month = (name: string) => MONTHS.get(name.toLowerCase()) ?? 0;
  for (const m of text.matchAll(
    /(?<![\p{L}\d])(\d{1,2})(?:er|\.)?\s+(?:de\s+)?(\p{L}{3,})\.?\s+(?:de\s+)?(\d{4})(?!\d)/gu,
  ))
    if (month(m[2]) > 0)
      out.push(`${m[3]}-${pad(month(m[2]))}-${pad(Number(m[1]))}`);
  for (const m of text.matchAll(
    /(?<![\p{L}\d])(\p{L}{3,})\.?\s+(\d{1,2}),?\s+(\d{4})(?!\d)/gu,
  ))
    if (month(m[1]) > 0)
      out.push(`${m[3]}-${pad(month(m[1]))}-${pad(Number(m[2]))}`);
  return out;
}

/** The first alternative whose catalogue "Not for" the data does not hit: a dot strip shows several readings per
 *  lane, so with one row per category it is the wrong type (stress-x, Qwen3.5-9B, 2026-11-13: the menu offered it,
 *  the model read its "Not for" as a refusal and resubmitted twelve times). */
export function distinctAlternative(
  type: string,
  profile: {
    rowCount?: number;
    columns?: { type?: string; distinct?: number }[];
  },
): string | undefined {
  const onePerCategory = (profile.columns ?? [])
    .filter((c) => c.type === "text")
    .every((c) => c.distinct === profile.rowCount);
  // A chart type the table does not list is paired with bars, the one idea every category measure can take: without
  // one the harness could not build the menu, and Qwen3.5-9B never called show_candidates (sealed6-pl-exports-partners).
  const ideas = DISTINCT_FROM[type] ?? (type === "Bar and column" ? [] : ["Bar and column"]);
  return ideas.find((t) => !(t === "Dot strip" && onePerCategory));
}

/** What this harness's kits draw of grouped readings, where the catalogue's general caution says otherwise. */
const GROUPED_WHY: Record<string, string> = {
  "Box plot": "This kit draws every reading as a point beside its box, so the sample size and the shape stay visible, with each group's median and maximum on one scale: the caution about hidden readings does not apply.",
  "Small multiples": "One panel of bars per group: the statistics the takeaway names, without the readings behind them.",
};

/** For a type the 12B reached for, catalogue types that see the same data as a DIFFERENT idea. */
const DISTINCT_FROM: Record<string, string[]> = {
  "Bar and column": ["Dot strip", "Treemap", "Pie and donut"],
  "Pie and donut": ["Treemap", "Bar and column"],
  Treemap: ["Pie and donut", "Bar and column"],
  "Stacked bar": ["Pie and donut", "Bar and column"],
  Line: ["Slope (slopegraph)", "Small multiples", "Bump (ranking-over-time)"],
  "Slope (slopegraph)": ["Line", "Dumbbell (range plot)", "Bar and column"],
  "Area (and stacked area)": [
    "Bar and column",
    "Small multiples",
    "Slope (slopegraph)",
  ],
  "Diverging bar": ["Dot strip", "Bar and column", "Slope (slopegraph)"],
  Choropleth: [
    "Proportional symbol (symbol / bubble map)",
    "Cartogram (area distortion — and tile cartogram)",
    "Hex grid (spatial binning — and hex cartogram)",
  ],
  "Proportional symbol (symbol / bubble map)": ["Choropleth", "Dot density"],
  "Cartogram (area distortion — and tile cartogram)": [
    "Choropleth",
    "Proportional symbol (symbol / bubble map)",
  ],
  "Hex grid (spatial binning — and hex cartogram)": [
    "Choropleth",
    "Proportional symbol (symbol / bubble map)",
  ],
  "Dot density": ["Proportional symbol (symbol / bubble map)", "Choropleth"],
  "Flow map (route — and origin-destination)": [
    "Proportional symbol (symbol / bubble map)",
    "Choropleth",
  ],
  Locator: ["Proportional symbol (symbol / bubble map)", "Choropleth"],
  "Contour / isoline": [
    "Choropleth",
    "Hex grid (spatial binning — and hex cartogram)",
  ],
};
const distinctHint = (types: string[]) => {
  const alt = [...new Set(types.flatMap((t) => DISTINCT_FROM[t] ?? []))].filter(
    (t) => !types.includes(t),
  );
  return alt.length
    ? ` Different ideas to pair with ${types.join(" / ")}: ${alt.join(", ")}.`
    : "";
};

const text = (t: string) => ({
  content: [{ type: "text" as const, text: t }],
  details: {},
});

/**
 * Removes the size of every slot whose format takes none (web, scrolly). The journalist answered
 * "Landscape" before the format was known; Splash then asks for the field to be left out, and no tool
 * removes a field, so the 12B apologised and looped until the same-failure stop.
 */
/** The header of the story's frozen CSV, for refusals that must point the model at the data. */
function sourceColumns(storyDir: string): string[] {
  const dir = join(storyDir, "source");
  if (!existsSync(dir)) return [];
  const csv = readdirSync(dir).find((f) => f.endsWith(".csv"));
  if (!csv) return [];
  const head = readFileSync(join(dir, csv), "utf8").split("\n")[0] ?? "";
  return head
    .split(/[,;\t]/)
    .map((c) => c.trim().replace(/^"|"$/g, ""))
    .filter(Boolean);
}

export async function dropUnsizedSizes(path: string): Promise<string[]> {
  if (!existsSync(path)) return [];
  const { meta } = parseStoryboard(readFileSync(path, "utf8"));
  const dropped: string[] = [];
  for (const slot of meta.slots ?? []) {
    if (
      slot.size === undefined ||
      slot.size === null ||
      !slot.format ||
      slot.medium === "image"
    )
      continue;
    if ((SIZED_FORMATS as readonly string[]).includes(String(slot.format)))
      continue;
    await mutateStoryboard(path, {
      slot: { id: String(slot.id), fields: { size: null } },
    });
    dropped.push(String(slot.id));
  }
  return dropped;
}

/**
 * The format code for the journalist's words. The 12B passed "interactive web" — the journalist's
 * answer — as the format, was refused, then changed the slot's medium to a map on its own and looped.
 */
const MEDIUM_WORDS: Record<string, RegExp> = {
  chart: /\b(chart|graph|graphique|diagramm|grafik|gráfico|grafico|wykres)/i,
  map: /\b(map|carte|karte|mapa|mappa)/i,
  image: /\b(image|photo|picture|bild|imagen|immagine|zdjęcie)/i,
};

/**
 * The slot field a short answer closes, when the first open question is that field's closed question: "Video." to the
 * format question, "A chart." to the medium one. The harness records it, so the model has no turn to argue it away
 * (p1-repro-vietnam-clean-cooking, 12B, 2026-12-01: "Video." refused twice in prose, four minutes of the cap).
 */
export function closedSlotAnswer(gaps: string[], answer: string): { field: "medium" | "format"; value: string } | null {
  const first = gaps.find((g) => !/survey of other subjects/.test(g)) ?? "";
  const field = /^(no slot yet|slot 1: medium is missing)/.test(first)
    ? "medium"
    : /^slot 1: format is missing/.test(first)
      ? "format"
      : null;
  const words = answer
    .toLowerCase()
    .replace(/[.!]+\s*$/, "")
    .replace(/^(a|an|the)\s+/, "")
    .trim();
  if (!field || !/^[\p{L} ]+$/u.test(words) || words.split(/\s+/).length > 2) return null;
  if (field === "medium") {
    const coded = closedCode("medium", words);
    if (coded) return { field, value: coded };
    const hits = Object.keys(MEDIUM_WORDS).filter((m) => MEDIUM_WORDS[m]!.test(words));
    return hits.length === 1 ? { field, value: hits[0]! } : null;
  }
  const code = formatCode(words);
  return ["static", "web", "video", "scrolly"].includes(code) ? { field, value: code } : null;
}

/**
 * The record a journalist's answer makes, when it answers the question the turn asked best and that field is open: the
 * hand in their own words, a named language as its code, a closed slot answer. p1-repro-vietnam-clean-cooking (12B,
 * 2026-12-01) spent two model turns on each hand answer — ask, then copy the words into record_hand.
 */
export function heardAnswer(
  gaps: string[],
  asked: string,
  answer: string,
): { tool: "record_hand" | "record_language" | "record_slot"; args: Record<string, string> } | null {
  const said = answer.trim();
  if (!said || said.endsWith("?") || /^(i don'?t know|no idea|not sure)\b/i.test(said)) return null;
  const questions: Record<string, string> = { ...FIELD_QUESTIONS, language: "In which language is this piece published?" };
  const put = questionsIn(asked);
  const score = (f: string) => overlap(questions[f]!, put);
  const best = Object.keys(questions).reduce((a, b) => (score(b) > score(a) ? b : a));
  const open = (f: string) => gaps.some((g) => g.startsWith(`${f} is missing`));
  if (score(best) >= 0.5 && open(best) && best !== "takeaway") {
    if (best !== "language") return { tool: "record_hand", args: { field: best, value: said } };
    const words = said.split(/\s+/);
    const code = words.length <= 4 && !/^(not?|non|pas|nicht|kein|nie|niet|não|όχι|δεν)$/i.test(words[0]!) ? languageNamed(said) : undefined;
    return code ? { tool: "record_language", args: { code } } : null;
  }
  // The families question, answered in the journalist's words: the intent is theirs verbatim, in any language, and the
  // family is read from it later by show_candidates (sealed6-pl-mix-change run 4, 12B, 2026-12-02).
  if (overlap(SLOT_QUESTIONS.intent!, put) >= 0.5 && gaps.some((g) => g.startsWith("slot 1: intent is missing")))
    return { tool: "record_slot", args: { slot: "1", field: "intent", value: said } };
  const slot = closedSlotAnswer(gaps, said);
  return slot ? { tool: "record_slot", args: { slot: "1", field: slot.field, value: slot.value } } : null;
}

/**
 * The question the first gap puts to the journalist word for word, where the model has nothing to add to it: their hand,
 * the language, the family of the message. The format and the medium carry the model's recommendation, so it asks them.
 */
export function dictatedQuestion(gaps: string[]): string | undefined {
  const question = gaps[0]?.match(/^(?:slot 1: )?\w+ is missing — ask the journalist "([^"]+)"/)?.[1];
  return question && question !== SLOT_QUESTIONS.format && question !== SLOT_QUESTIONS.medium && !gaps[0]!.startsWith("takeaway") ? question : undefined;
}

/** The first thing a tool status leaves open, as the one step to take next. */
export function nextStep(status: string): string | undefined {
  const first = status.match(/Still open \(\d+\): ([^|]*)/)?.[1]?.trim();
  if (!first) return undefined;
  const question = first.match(/ask the journalist "([^"]+)"/)?.[1];
  return question ? `ask the journalist "${question}" and end your turn` : first;
}

/**
 * Why a turn is not sent: it puts a question to the journalist while the only thing open before the slot is the survey,
 * which is the model's own record (p1-repro-vietnam-clean-cooking, 12B, 2026-12-01: three turns asked the journalist
 * for an angle). The medium question, which the survey gap names next, goes through.
 */
export function surveyAsked(said: string, gaps: string[]): string | undefined {
  if (!gaps.some((g) => /survey of other subjects/.test(g))) return undefined;
  if (!gaps.every((g) => /survey of other subjects|^no slot yet/.test(g))) return undefined;
  const asked = said.split(/(?<=\?)/).filter((q) => q.trim().endsWith("?"));
  if (!asked.length || asked.some((q) => overlap(SLOT_QUESTIONS.medium, q) >= 0.5)) return undefined;
  return "the survey of other subjects is yours to record, not a question for the journalist: call record_subject with ONE other angle this data supports that the takeaway does not use, then ask the journalist \"Should this be a chart, a map or an image?\"";
}

export function formatCode(words: string): string {
  const coded = closedCode("format", words);
  if (coded) return coded;
  const w = words.toLowerCase();
  if (/scroll/.test(w)) return "scrolly";
  if (/video|motion|animat|film/.test(w)) return "video";
  if (/\bweb\b|interactive|online|page|html/.test(w)) return "web";
  if (/static|still|image|png|print|picture/.test(w)) return "static";
  return words.trim();
}

/** One CSV line's cells, reading double-quoted cells that hold commas. */
function csvCells(line: string): string[] {
  const out: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') ((cell += '"'), i++);
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") (out.push(cell.trim()), (cell = ""));
    else cell += c;
  }
  out.push(cell.trim());
  return out;
}

/**
 * The row holding the maximum or minimum of `column`, at the latest time `entity` has (the same rule as the craft's
 * claimCheck): undefined when the data cannot say.
 */
export function extremeRow(
  csv: string,
  column: string,
  entity: string,
  shape: "maximum" | "minimum",
) {
  const [head, ...lines] = csv.split(/\r?\n/).filter((l) => l.trim());
  const header = csvCells(head ?? "");
  const rows = lines.map(csvCells);
  const col = header.indexOf(column);
  const named = header.findIndex(
    (_, i) => i !== col && rows.some((r) => r[i] === entity),
  );
  if (col < 0 || named < 0) return undefined;
  const time = header.findIndex(
    (c, i) =>
      i !== col &&
      /^(year|ann[ée]e|jahr|rok|ano|año|anno|date|t|time|period)$/i.test(c),
  );
  const times =
    time < 0
      ? []
      : rows
          .filter((r) => r[named] === entity)
          .map((r) => Number(r[time]))
          .filter(Number.isFinite);
  const now = times.length ? Math.max(...times) : undefined;
  const live = rows.filter(
    (r) =>
      (now === undefined || Number(r[time]) === now) &&
      r[col] !== "" &&
      Number.isFinite(Number(r[col])),
  );
  if (!live.length) return undefined;
  const best = live.reduce((b, r) =>
    (
      shape === "maximum"
        ? Number(r[col]) > Number(b[col])
        : Number(r[col]) < Number(b[col])
    )
      ? r
      : b,
  );
  return {
    name: best[named],
    value: Number(best[col]),
    when: now === undefined ? "" : ` in ${now}`,
  };
}

/** Words of movement between places, in the stories' languages (folded, accents off). */
const MOVEMENT =
  /(?<!\p{L})(?:movement|moving|flows?|journey|route|migrat\w*|exodus|mouvement|flux|trajet|exode|ruch\w*|przeplyw\w*|migracj\w*|κινηση|ροη|μετακινηση|μεταναστευση|movimiento|flujo|desplazamiento|bewegung|wanderung|حركة|تدفق|نزوح|هجرة)/u;

export function storyboardTools(
  bases: Bases,
  dialogue: Dialogue,
  {
    slots: allowedSlots = ["1"],
    exchange,
    delivered = new Set<string>(),
  }: {
    slots?: string[];
    /** references/exchange.md: when given, a record result carries the section of the movement it opens (plan 1.1). */
    exchange?: string;
    /** The movements this session was already given, shared with the driver's first message. */
    delivered?: Set<string>;
  } = {},
) {
  const path = join(bases.storyDir, "STORYBOARD.md");
  /** Slot → the journalist turn count when the harness recorded a menu nobody had shown yet. */
  const menuUnanswered = new Map<string, number>();
  /** "slot:field" → refusals since that field last recorded or was handed over (plan U11). */
  const slotRefusals = new Map<string, number>();

  /** The journalist's question for one slot field, with its options; undefined when there is none to ask yet. */
  function slotQuestion(slot: string, field: string): string | undefined {
    if (field === "chosen") {
      const shown = currentSlot(slot)?.candidates;
      return Array.isArray(shown) && shown.length ? `Which one: ${shown.join(", ")}?` : undefined;
    }
    return (
      SLOT_QUESTIONS[field] ??
      { size: "Landscape, square or portrait?", producer: "Custom or Datawrapper?" }[field]
    );
  }

  /**
   * record_slot under the per-slot rule: the second refusal of one field on one slot, whatever its wording, hands that
   * field's question to the journalist. The conversation's loop detection keys on identical call and output, and missed
   * "static", then "web", then "video" after "A chart." (sealed5-br-northeast-top rerun, 12B, 2026-11-30).
   */
  async function underSlotRule<T>(args: { slot: string; field: string; value: string }, run: () => Promise<T>): Promise<T> {
    const key = `${args.slot}:${args.field}`;
    try {
      const result = await run();
      slotRefusals.delete(key);
      return result;
    } catch (e) {
      if (!(JOURNALIST_SLOT_FIELDS as readonly string[]).includes(args.field)) throw e;
      // A repeat of the recorded value is no question for the journalist: the refusal already names the open gap, and
      // handing the field back asked the journalist a recorded intent again (sealed6-pl-mix-change, 12B, 2026-12-02).
      const stored = currentSlot(args.slot)?.[args.field];
      const asStored = args.field === "format" ? formatCode(String(args.value ?? "")) : String(args.value ?? "");
      if (stored !== undefined && String(stored).toLowerCase() === asStored.trim().toLowerCase()) throw e;
      const seen = (slotRefusals.get(key) ?? 0) + 1;
      const question = slotQuestion(args.slot, args.field);
      // An intent no word of the journalist's supports was read off a reference, not heard: only they can answer it, so
      // it is handed over at once (p1-repro-vietnam-clean-cooking, 12B, 2026-12-01: six minutes of the cap).
      const said = [dialogue.lastJournalist, ...(dialogue.history ?? []).map((x) => x.answer)].join(" ");
      const unheard = args.field === "intent" && overlap(String(args.value ?? ""), said) === 0;
      // The journalist has just answered this very question: asking it again only repeats their answer. The student
      // recording a translation of it is sent back to their words (sealed6-pl-mix-change run 3, 12B, 2026-12-02).
      const answered = dialogue.lastJournalist?.trim();
      if (unheard && question && answered && overlap(question, dialogue.lastProposal ?? "") >= 0.6) {
        slotRefusals.set(key, seen);
        throw new Error(
          `${args.field} is the journalist's own words, in their language — they have just answered it. Record exactly: record_slot ${args.slot} ${args.field} ${JSON.stringify(answered)}`,
        );
      }
      if ((seen < SLOT_RULE_AT && !unheard) || !question) {
        slotRefusals.set(key, seen);
        throw e;
      }
      slotRefusals.delete(key);
      const why = String((e as Error)?.message ?? e).split(/(?<=[.:])\s/)[0].slice(0, 160);
      throw new Error(
        `slot ${args.slot}'s ${args.field} was refused ${seen} times (last: ${why}) — it is the journalist's to answer: ask the journalist "${question}", end your turn, then record_slot ${args.slot} ${args.field} with their words. ${SLOT_RULE_MARK}`,
      );
    }
  }
  const journalistTurns = () => (dialogue.history?.length ?? 0) + (dialogue.lastJournalist ? 1 : 0);

  async function ensureFile() {
    if (!existsSync(path))
      await writeStoryboardAtomic(path, "---\nslots: []\n---\n");
  }

  async function ensureSlot(id: string) {
    await ensureFile();
    const { meta } = parseStoryboard(readFileSync(path, "utf8"));
    if ((meta.slots ?? []).some((s: { id: unknown }) => String(s.id) === id))
      return;
    const body = readFileSync(path, "utf8");
    const withSlot = body.includes("slots: []")
      ? body.replace("slots: []", `slots:\n  - id: ${id}`)
      : body.replace(/\n---\n/, `\n  - id: ${id}\n---\n`);
    await writeStoryboardAtomic(path, withSlot);
    // A single-slot run's slot proves the confirmed takeaway (SKILL.md: "the confirmed claim in proves").
    const takeaway = (meta as unknown as Record<string, unknown>).takeaway;
    if (takeaway && allowedSlots.length === 1)
      await mutateStoryboard(path, {
        slot: { id, fields: { proves: String(takeaway) } },
      });
  }

  const currentSlot = (id: string): Record<string, any> | undefined =>
    existsSync(path)
      ? (parseStoryboard(readFileSync(path, "utf8")).meta.slots ?? []).find(
          (s: { id: unknown }) => String(s.id) === id,
        )
      : undefined;

  const slotFormat = (id = "1") => String(currentSlot(id)?.format ?? "static");
  const slotMedium = (id = "1") => String(currentSlot(id)?.medium ?? "chart");
  /** Whether this local harness has a kit for the type in the slot's format. */
  const drawable = (type: string, id = "1") => adapterFor(type, slotFormat(id));

  /** The family the student read in each slot's free intent answer (show_candidates family), until a new intent. */
  const familyRead = new Map<string, string>();
  // Picks that read no family since the intent was recorded: the first sends the question to the journalist, the next asks the closest.
  const familyMisses = new Map<string, number>();

  /** Whether the journalist's own words, in any answer so far, name this type. */
  function journalistNamed(type: string, medium: string): boolean {
    let canon: string;
    try {
      canon = canonicalTreatment(type, medium);
    } catch {
      return false;
    }
    const said = [
      dialogue.lastJournalist,
      ...(dialogue.history ?? []).map((h) => h.answer),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const words = (s: string) =>
      s
        .toLowerCase()
        .split(/[^a-z0-9\u00c0-\u024f]+/)
        .filter(
          (w) => w.length > 2 && !["and", "chart", "map", "the"].includes(w),
        );
    return [type, canon].some((name) => {
      const w = words(name.replace(/\(.*?\)/g, ""));
      return w.length > 0 && w.every((x) => said.includes(x));
    });
  }

  /** Whether the profiled data carries a route: coordinates, or an origin and a destination. */
  function hasRoute(): boolean {
    const profile = JSON.parse(
      readFileSync(join(bases.storyDir, "source", "profile.json"), "utf8"),
    );
    const names: string[] = (profile.columns ?? []).map((c: { name: string }) =>
      String(c.name).toLowerCase(),
    );
    if (
      names.some((n) =>
        /(^|_)(lat|latitude|lon|lng|longitude|origin|destination|from|to|route|stop)(_|$)/.test(
          n,
        ),
      )
    )
      return true;
    return movementIntent();
  }

  function hasCoordinates(): boolean {
    const profile = JSON.parse(readFileSync(join(bases.storyDir, "source", "profile.json"), "utf8"));
    const names: string[] = (profile.columns ?? []).map((c: { name: string }) => String(c.name).toLowerCase());
    const has = (re: RegExp) => names.some((n) => re.test(n));
    return has(/(^|_)(lat|latitude|y)(_|$)/) && has(/(^|_)(lon|lng|long|longitude|x)(_|$)/);
  }

  function movementIntent(): boolean {
    // One row per destination with the origin left to the story ("Movement from one place to many.") is a fan out of
    // one origin, which the flow map draws: refused for want of an origin column, sealed6-syria-refugees-flow (12B,
    // 2026-12-06) drew a hex grid instead. The journalist's intent naming movement, in any story language, says so.
    const slots = existsSync(path) ? (parseStoryboard(readFileSync(path, "utf8")).meta.slots ?? []) : [];
    const intents = (slots as { intent?: unknown }[]).map((x) => String(x.intent ?? ""));
    // A family's own name ("Sequence or flow.") says which family, not that anything moves between places.
    return intents.some((i) => !familyFor(i) && MOVEMENT.test(i.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")));
  }

  /** The statistics the takeaway states of grouped readings: only each group's own readings draw them, so code decides the need. */
  const statedStatistics = () => storyStatistics(bases.storyDir, storyTakeaway());

  /** Two candidates for a need: its table's first drawable type, then the next one that is a different idea. */
  function rankedForNeed(
    need: ReturnType<typeof readNeeds>[number],
    family: string,
    medium: string,
    id: string,
    grouped = false,
  ) {
    // A row the table removes when "the data is a rate" stays off a rate's menu: run 12 drew circles sized by a fertility rate.
    const rate = isRate(
      storyTakeaway(),
      JSON.parse(
        readFileSync(join(bases.storyDir, "source", "profile.json"), "utf8"),
      ),
    );
    const typed = (rows: typeof need.rows) =>
      rows.flatMap((r) => {
        if (rate && /\brate\b/i.test(r.not)) return [];
        // The harness's strip and swarm draw one reading per name: a group's many readings would be refused.
        if (grouped && /^(Dot strip|Beeswarm)/.test(r.name)) return [];
        try {
          const type = canonicalTreatment(r.name, medium);
          // A locator draws each site at its lon and lat: a table of countries holds none, and every site fell at
          // (0, 0), refused to the cap (sealed6-syria-refugees-flow run 3, 12B, 2026-12-06).
          if (type === "Locator" && !hasCoordinates()) return [];
          return drawable(type, id) ? [{ type, why: r.use }] : [];
        } catch {
          return [];
        }
      });
    // The need's own table first; a need this harness draws nothing for borrows its family's other tables.
    const own = typed(need.rows);
    const pool = [
      ...own,
      ...needsFor(family).flatMap(({ need: n }) =>
        n === need ? [] : typed(n.rows),
      ),
    ];
    const seen = new Set<string>();
    const ranked = pool.filter((c) => !seen.has(c.type) && seen.add(c.type));
    const profile = JSON.parse(
      readFileSync(join(bases.storyDir, "source", "profile.json"), "utf8"),
    );
    const format = slotFormat(id);
    const fits = (pair: { type: string; why: string }[]) => {
      try {
        formatCandidateRows({
          medium,
          candidates: pair.map((c) => ({ ...c, format })),
          profile,
        });
        return true;
      } catch {
        return false;
      }
    };
    const lead =
      ranked.find((c) =>
        fits([
          c,
          { type: distinctAlternative(c.type, profile) ?? c.type, why: "" },
        ]),
      ) ?? ranked[0];
    if (!lead)
      throw new Error(
        `this local harness draws none of the types for "${need.title}" in ${format}; types it draws: ${LOCAL_MENU(format, medium)}`,
      );
    const second = ranked.find((c) => c !== lead && fits([lead, c]));
    const alt = distinctAlternative(lead.type, profile);
    return [
      lead,
      second ?? {
        type: alt ?? lead.type,
        why: "a different way of seeing the same values",
      },
    ];
  }

  const storyTakeaway = () =>
    String(parseStoryboard(readFileSync(path, "utf8")).meta.takeaway ?? "");

  const status = async () => {
    await dropUnsizedSizes(path);
    const { meta } = parseStoryboard(readFileSync(path, "utf8"));
    const gaps = gapsForModel(
      answeredGaps(checkStoryboard(meta), dialogue),
    ).map((g) => withNeedMenu(g, meta.slots ?? [], familyRead));
    if (!gaps.length && !existsSync(join(bases.storyDir, "SUBJECTS.md")))
      // Run 12 (Qwen3.5-9B, 2026-11-25), told to propose an angle "to the journalist", asked them four times.
      gaps.push(
        "the survey of other subjects is open — it is yours to record, not a question for the journalist: call record_subject with ONE other angle this data supports that the takeaway does not use, then tell the journalist in one line what you recorded",
      );
    return gaps.length
      ? `Still open (${gaps.length}): ${gaps.slice(0, 4).join(" | ")}${exchange ? stepText(exchange, gaps[0], delivered) : ""}`
      : "Gate 2 can close: every field is recorded.";
  };

  const recordTakeaway = defineTool({
    name: "record_takeaway",
    label: "Record takeaway",
    description:
      "Record the journalist's confirmed takeaway (Gate 1), word for word. The code checks it against the data and tells you whether it is supported; a contradicted takeaway must be corrected with the journalist or recorded with their override reason.",
    parameters: Type.Object({
      sentence: Type.String(),
      override: Type.Optional(Type.String()),
    }),
    async execute(_id, { sentence, override }) {
      // G1 records the journalist's sentence verbatim: a paraphrase they nodded at is not their takeaway.
      assertJournalistOwns("takeaway", sentence, dialogue, {
        acceptProposal: false,
      });
      // Every number in it is one the journalist wrote, and an override reason is theirs too: run 8 of
      // sealed2-fr-europe-lowest (Qwen, 2026-11-25) recorded "Montenegro had 1.803" with a reason of its own.
      const written = [
        dialogue.lastJournalist,
        ...(dialogue.history ?? []).map((h) => h.answer),
      ].join(" ");
      const numeral = (t: string): string[] =>
        t.match(/\d+(?:[.,]\d+)*/g) ?? [];
      const unsaid = numeral(sentence).filter(
        (n) => !numeral(written).includes(n),
      );
      if (unsaid.length)
        throw new Error(
          `the takeaway carries ${unsaid.map((n) => JSON.stringify(n)).join(", ")}, which the journalist never wrote: record their sentence exactly, or ask them to write the corrected sentence themselves and end your turn`,
        );
      // An override reason nobody gave is not used: refusing the whole call over it looped run 9 (Qwen, 2026-11-25)
      // into the storyboard cap while the journalist's corrected sentence needed none.
      let unowned = false;
      if (override !== undefined)
        try {
          assertJournalistOwns("override", override, dialogue, {
            acceptProposal: false,
          });
        } catch {
          unowned = true;
          override = undefined;
        }
      // A "yes" to the desk's reading of the article is not the sentence the reader keeps (stress-x, 2026-11-12).
      // Only a turn that ASKED for the takeaway makes a yes one: "should I record the takeaway with your override?" named
      // it, and the yes refused once was recorded on the fourth try (sealed3-ur-china-india, 12B, 2026-11-27). A yes
      // recorded a turn late is still a yes to the reading.
      const askedTakeaway = (p: string) =>
        /one sentence|une (seule )?phrase|(reader|lecteur)\b.{0,40}\b(keep|retenir|retienne)|(keep|retenir)\b.{0,40}\b(reader|lecteur)/i.test(
          p ?? "",
        );
      const exchanges = [
        {
          proposal: dialogue.lastProposal ?? "",
          answer: dialogue.lastJournalist ?? "",
        },
        ...(dialogue.history ?? []),
      ];
      if (
        exchanges.some(
          (e) =>
            affirms(e.answer.trim()) &&
            overlap(sentence, e.answer) >= 0.6 &&
            !askedTakeaway(e.proposal),
        )
      )
        throw new Error(
          `that answer confirms your reading of the article; it is not the takeaway. Ask the journalist exactly this and end your turn: "${FIELD_QUESTIONS.takeaway}"`,
        );
      const profile = JSON.parse(
        readFileSync(join(bases.storyDir, "source", "profile.json"), "utf8"),
      );
      const csv = readFileSync(
        join(bases.storyDir, "source", "data.csv"),
        "utf8",
      );
      // The sentence a reader keeps never names a data column; one that does is an answer to
      // another question (in a run the 12B recorded the claim-shape answer as the takeaway).
      const named = csv
        .split(/\r?\n/)[0]
        .split(",")
        .map((c) => c.trim())
        .filter((c) => /[_]/.test(c) && sentence.includes(c));
      if (named.length)
        throw new Error(
          `that is not a takeaway: it names the data column ${named.join(", ")}. The takeaway is the one sentence the journalist wants the reader to keep; ask them for it.`,
        );
      const resolved = resolveGrounding(sentence, profile, { csv });
      let grounding: string;
      try {
        grounding = groundingScalar(resolved, { override });
      } catch (e) {
        if (!unowned) throw e;
        throw new Error(
          `${(e as Error).message}. The override reason you passed is not the journalist's own words, so it was not used: ask them whether they correct the sentence (they write it) or keep it, and why, and end your turn`,
        );
      }
      await ensureFile();
      await mutateStoryboard(path, {
        topLevel: { takeaway: sentence, grounding },
      });
      if (allowedSlots.length === 1) {
        const slot = currentSlot(allowedSlots[0]);
        if (slot && !slot.proves)
          await mutateStoryboard(path, {
            slot: { id: allowedSlots[0], fields: { proves: sentence } },
          });
      }
      return text(
        `recorded takeaway; grounding: ${grounding} (${resolved.detail ?? ""}). ${await status()}`,
      );
    },
  });

  // The credit question asks "as of what date?": a credit answer that wrote one date (or, with no day, one year) is the
  // journalist's as-of, recorded here. gx-connected-scatter-full and real-gwis-wildfire-counts (12B, 2026-11-07..11-20)
  // ran out the storyboard cap on effectiveDate alone, the date sitting in the credit they had already recorded.
  const asOfFromCredit = async (credit: string) => {
    const meta = parseStoryboard(readFileSync(path, "utf8")).meta as {
      effectiveDate?: unknown;
    };
    if (meta.effectiveDate) return;
    const days = [...new Set(isoDates(credit))];
    const years = days.length
      ? []
      : [...new Set(credit.match(/\b(?:19|20)\d{2}\b/g) ?? [])];
    const asOf =
      days.length === 1 ? days[0] : years.length === 1 ? years[0] : undefined;
    if (asOf)
      await mutateStoryboard(path, { topLevel: { effectiveDate: asOf } });
  };

  const recordHand = defineTool({
    name: "record_hand",
    label: "Record the journalist's hand",
    description: `Record one answer of the journalist's hand. field is one of: ${HAND.join(", ")}.`,
    parameters: Type.Object({ field: Type.String(), value: Type.String() }),
    async execute(_id, { field, value }) {
      if ((JOURNALIST_SLOT_FIELDS as readonly string[]).includes(field))
        throw new Error(
          `${field} belongs to a slot, not to the journalist's hand: call record_slot with slot "${allowedSlots[0]}", field "${field}" and the journalist's words`,
        );
      if (!(HAND as readonly string[]).includes(field))
        throw new Error(`field must be one of ${HAND.join(", ")}`);
      if (field === "effectiveDate") {
        // A date is owned only if the journalist wrote that date: word overlap let "2025-01-01" through
        // on an answer that said "dane za 2025 r., as of 2026-08-21". Formats may differ ("7 July 2026"
        // and "July 7, 2026" are one date); the record is ISO.
        const said = [
          dialogue.lastJournalist,
          ...(dialogue.history ?? []).map((h) => h.answer),
        ];
        const iso = isoDates(value)[0];
        const written = [
          ...new Set(said.flatMap((a) => (a ? isoDates(a) : []))),
        ];
        // No full date anywhere, but the answer to "as of what date?" carries a year: that year is their as-of.
        const exchanges = [
          { proposal: dialogue.lastProposal, answer: dialogue.lastJournalist },
          ...(dialogue.history ?? []),
        ];
        const years = written.length
          ? []
          : [
              ...new Set(
                exchanges
                  .filter(
                    ({ proposal, answer }) =>
                      answer &&
                      /as of what date|\bdate\b/i.test(proposal ?? ""),
                  )
                  .flatMap(
                    ({ answer }) => answer.match(/\b(?:19|20)\d{2}\b/g) ?? [],
                  ),
              ),
            ];
        if (years.includes(value.trim())) {
          await ensureFile();
          await mutateStoryboard(path, {
            topLevel: { effectiveDate: value.trim() },
          });
          return text(`recorded effectiveDate. ${await status()}`);
        }
        if (years.length)
          throw new Error(
            `effectiveDate must be a date the journalist wrote; they gave no day, only the year: record ${years.map((y) => JSON.stringify(y)).join(" or ")}`,
          );
        if (!iso || !written.includes(iso))
          throw new Error(
            written.length
              ? `effectiveDate must be a date the journalist wrote; ${JSON.stringify(value)} is not one — the dates they wrote: ${written.map((d) => JSON.stringify(d)).join(", ")}`
              : `effectiveDate must be a date the journalist wrote, and they wrote no date: ask the journalist "What date is the data as of?", and end your turn`,
          );
        value = iso;
      } else if (!(field === "limits" && /^none$/i.test(value.trim())))
        try {
          // The takeaway answer owns the takeaway only: the subject, written by the student from that sentence and never
          // asked, passed on its overlap with it (sealed2-fr-europe-lowest run 10, Qwen, 2026-11-25).
          const takeaway = existsSync(path)
            ? String(
                (
                  parseStoryboard(readFileSync(path, "utf8")).meta as {
                    takeaway?: unknown;
                  }
                ).takeaway ?? "",
              )
            : "";
          const fromTakeaway = (a?: string) =>
            !!takeaway && !!a && overlap(takeaway, a) >= 0.9;
          const rest = {
            ...dialogue,
            lastJournalist: fromTakeaway(dialogue.lastJournalist)
              ? ""
              : dialogue.lastJournalist,
            history: (dialogue.history ?? []).filter(
              (h) => !fromTakeaway(h.answer),
            ),
          };
          try {
            assertJournalistOwns(field, value, rest);
          } catch (e) {
            let fromIt = false;
            try {
              assertJournalistOwns(field, value, dialogue);
              fromIt = true;
            } catch {}
            if (fromIt && FIELD_QUESTIONS[field])
              throw new Error(
                `${field} must come from the journalist's answer to its own question, not from their takeaway: ask them exactly this and end your turn: "${FIELD_QUESTIONS[field]}"`,
              );
            throw e;
          }
        } catch (refused) {
          // Asked this field's own question, the journalist answered, and the model reworded the answer: the code
          // records their words itself. stress-v (Qwen3.5-9B, 2026-11-13) rewrote a limit three times past the refusal.
          const asked =
            FIELD_QUESTIONS[field] &&
            overlap(FIELD_QUESTIONS[field], questionsIn(dialogue.lastProposal ?? "")) >= 0.5;
          const answer = (dialogue.lastJournalist ?? "").trim();
          if (!asked || !answer || overlap(answer, value) < 0.4) throw refused;
          await ensureFile();
          await mutateStoryboard(path, { topLevel: { [field]: answer } });
          if (field === "credit") await asOfFromCredit(answer);
          return text(
            `recorded ${field} in the journalist's own words: ${JSON.stringify(answer)}. ${await status()}`,
          );
        }
      await ensureFile();
      await mutateStoryboard(path, { topLevel: { [field]: value } });
      if (field === "credit") await asOfFromCredit(value);
      return text(`recorded ${field}. ${await status()}`);
    },
  });

  const recordLanguage = defineTool({
    name: "record_language",
    label: "Record language",
    description:
      "Record the language the visual is written in (an ISO code such as en, fr, de).",
    parameters: Type.Object({ code: Type.String() }),
    async execute(_id, { code }) {
      if (!/^[a-z]{2}$/.test(code))
        throw new Error(
          `language must be a two-letter code, not ${JSON.stringify(code)}`,
        );
      await ensureFile();
      await mutateStoryboard(path, { topLevel: { language: code } });
      return text(`recorded language ${code}. ${await status()}`);
    },
  });

  const recordSlot = defineTool({
    name: "record_slot",
    label: "Record a slot field",
    description: `Record one field of a storyboard slot (slot is its id, e.g. "1"). The journalist chooses: ${JOURNALIST_SLOT_FIELDS.join(", ")}. You may refine: ${MODEL_SLOT_FIELDS.join(", ")} (the takeaway fills it). Candidates go through show_candidates. Recording format also records whether it is reachable; recording chosen also records the interaction its format promises.`,
    parameters: Type.Object({
      slot: Type.String(),
      field: Type.String(),
      value: Type.String(),
    }),
    execute: (_id, args) => underSlotRule(args, () => recordSlotOnce(args)),
  });

  async function recordSlotOnce({ slot, field, value: given }: { slot: string; field: string; value: string }) {
    {
      // A shown candidate filed under a closed field (format, size) is the treatment pick: the 12B recorded "Bar and
      // column" as the format on the journalist's "Yes.", was asked the format again, and the pick was lost (sealed5-
      // br-northeast-top rerun 2, 2026-11-30). It goes through chosen, whose ownership check still applies.
      if ((field === "format" || field === "size") && currentSlot(slot)?.chosen === undefined) {
        const shown: string[] = Array.isArray(currentSlot(slot)?.candidates) ? currentSlot(slot)!.candidates : [];
        const named = candidatesNamed(given, shown);
        const closed = field === "format"
          ? ["static", "web", "video", "scrolly"].includes(formatCode(given))
          : ["landscape", "square", "portrait"].includes(given.trim().toLowerCase()) || closedCode("size", given) !== undefined;
        if (named.length === 1 && !closed) {
          field = "chosen";
          given = named[0];
        }
      }
      let value = field === "format" ? formatCode(given) : given;
      // The medium's answer recorded as the format ("A map." → format "map", three times: sealed2-fr-europe-lowest,
      // the 12B, 2026-11-24). A format is one of four, and only the journalist says which.
      if (
        field === "format" &&
        !["static", "web", "video", "scrolly"].includes(value)
      )
        throw new Error(
          `format is one of static, web, video or scrolly, and ${JSON.stringify(given)} is none of them: ask the journalist "Static, interactive web, video or scrollytelling?", end your turn, then record_slot ${slot} format with their answer`,
        );
      // A size is stored as the toolchain spells it: "Landscape" passed through as given, the gate refused it, and
      // "landscape" was then refused as already recorded until the step stopped (sealed2-fr-korea-lowest, 12B, 2026-11-24).
      if (field === "size")
        value =
          ["landscape", "square", "portrait"].find(
            (s) => s === value.trim().toLowerCase(),
          ) ??
          closedCode("size", value) ??
          value;
      // A producer is one of two, stored as the gate spells it: "Custom" and "Comparison between places" were recorded
      // as written and refused by the gate until the storyboard's 20-minute cap (sealed6-me-water-stress, Qwen3.5-9B,
      // 2026-12-09).
      if (field === "producer") {
        const code =
          ["custom", "datawrapper"].find((s) => s === value.trim().toLowerCase().replace(/[.!]+$/, "")) ??
          closedCode("producer", value);
        if (!code)
          throw new Error(
            `producer is custom or datawrapper, and ${JSON.stringify(given)} is neither: ask the journalist "Custom or Datawrapper?", end your turn, then record_slot ${slot} producer with "custom" or "datawrapper"`,
          );
        value = code;
      }
      // A repeat of a recorded value changes nothing; the journalist's last answer belongs to a field still open.
      const stored = currentSlot(slot)?.[field];
      if (
        !["proves", "interaction"].includes(field) &&
        stored !== undefined &&
        String(stored).toLowerCase() === String(value).toLowerCase() &&
        !(field === "size" && String(stored) !== value)
      ) {
        const open = gapsForModel(
          checkStoryboard(parseStoryboard(readFileSync(path, "utf8")).meta),
        ).filter((g) => g.startsWith(`slot ${slot}:`));
        const last = dialogue.lastJournalist ?? "";
        // The journalist repeating the recorded answer means the question was asked twice (stress-p, 2026-11-13).
        if (overlap(String(value), last) >= 0.6)
          throw new Error(
            `slot ${slot} ${field} is already "${value}" — do not ask it again. Next: ${open[0] ?? "nothing is open on this slot"}`,
          );
        throw new Error(
          `slot ${slot} ${field} is already "${value}". The journalist's last answer ${JSON.stringify(last.slice(0, 80))} answers a field still open — ${open.slice(0, 3).join(" | ")}: record it there.`,
        );
      }
      // A medium is what is drawn. sealed2-fr-europe-lowest (12B, Osaurus, 2026-11-24): medium = "static" was kept, and
      // every format after it was refused as "not a medium this toolchain produces".
      if (field === "medium" && !MEDIUM_WORDS[value.toLowerCase()])
        value =
          Object.keys(MEDIUM_WORDS).find((k) => MEDIUM_WORDS[k].test(value)) ??
          closedCode("medium", value) ??
          value;
      if (field === "medium" && !MEDIUM_WORDS[value.toLowerCase()]) {
        const asFormat = formatCode(value);
        throw new Error(
          ["static", "web", "video", "scrolly"].includes(asFormat)
            ? `${JSON.stringify(value)} is a format, not a medium: record it with field "format" (record_slot ${slot} format ${asFormat}). The medium is what is drawn — ask the journalist whether this slot is a chart, a map or an image.`
            : `${JSON.stringify(value)} is not a medium: the medium is what is drawn, chart, map or image — record the one the journalist names.`,
        );
      }
      // The medium is the journalist's: refused a format, the 12B once switched a chart slot to a map
      // nobody asked for, and looped on the same refusal.
      if (field === "medium" && MEDIUM_WORDS[value.toLowerCase()]) {
        const said = [
          dialogue.lastJournalist,
          ...(dialogue.history ?? []).map((h) => h.answer),
        ].join(" ");
        // In any language the closed-answer lexicon reads: "Ένα γράφημα." named a chart (sealed6-gr-summer-maxima, 2026-12-03).
        const named = [dialogue.lastJournalist, ...(dialogue.history ?? []).map((h) => h.answer)].some(
          (a) => namesCode("medium", value.toLowerCase(), String(a ?? "")),
        );
        if (!MEDIUM_WORDS[value.toLowerCase()].test(said) && !named)
          throw new Error(
            `the journalist has not named a medium (their last words: ${JSON.stringify(dialogue.lastJournalist)}). Ask them whether this slot is a chart, a map or an image, and end your turn; record the medium they then name.`,
          );
      }
      const all = [
        ...JOURNALIST_SLOT_FIELDS,
        ...MODEL_SLOT_FIELDS,
      ] as readonly string[];
      if (field === "candidates")
        throw new Error(
          "candidates are recorded with show_candidates, not record_slot",
        );
      // Asked again once it is set, a 12B looped three times on the refusal below; a repeat changes nothing, so say so.
      if (field === "interaction" && currentSlot(slot)?.interaction)
        return text(
          `interaction is already recorded as ${currentSlot(slot)!.interaction} (it follows the chosen treatment and format); nothing to change. ${await status()}`,
        );
      if (field === "interaction")
        throw new Error(
          "interaction is recorded automatically when you record the journalist's chosen treatment; record chosen",
        );
      if ((HAND as readonly string[]).includes(field))
        throw new Error(
          `${field} belongs to the journalist's hand, not to a slot: call record_hand with field "${field}" and the same value`,
        );
      if (!all.includes(field))
        throw new Error(`field must be one of ${all.join(", ")}`);
      const answers = [
        dialogue.lastJournalist,
        ...(dialogue.history ?? []).map((h) => h.answer),
      ];
      // sealed5-cc-indonesia-rise (12B, 2026-11-30): the harness recorded a menu, and the model recorded Area on the
      // "Yes." the journalist gave before that menu existed. A recorded menu is answered by a later turn.
      if (field === "chosen" && menuUnanswered.get(slot) === journalistTurns())
        throw new Error(
          `the journalist has not seen the menu the harness recorded for slot ${slot}: show it to them, ask which one, and end your turn; record_slot ${slot} chosen with the answer they then give.`,
        );
      if (field === "chosen") menuUnanswered.delete(slot);
      if (field === "chosen") {
        // The journalist named a different catalogue type than the one the model is recording.
        const medium0 = String(currentSlot(slot)?.medium ?? "chart");
        // The most recent answer in which the journalist named a type is their choice: a later "Yes."
        // to the model's substitute does not override it (the 12B once told the journalist Line was
        // not in the catalogue, which is false, and recorded Area on the "Yes.").
        let named = "";
        for (const a of answers) {
          try {
            named = canonicalTreatment(a, medium0);
            break;
          } catch {}
        }
        if (named && !sameTreatment(value, named, medium0)) {
          const shown: string[] = Array.isArray(currentSlot(slot)?.candidates)
            ? currentSlot(slot)!.candidates
            : [];
          if (shown.some((c) => c.toLowerCase() === named.toLowerCase()))
            throw new Error(
              `the journalist chose ${named}, not ${value}: record chosen ${named}.`,
            );
          // The journalist named a catalogue type the menu did not offer. Asked to rebuild the menu, a 12B apologised
          // for nine turns while the journalist answered "Bar and column." each time: the choice is theirs, so the
          // harness puts it on the menu and records it.
          await mutateStoryboard(path, {
            slot: { id: slot, fields: { candidates: [...shown, named] } },
          });
          value = named;
        }
      }
      // The journalist named a format and a type the harness draws in it: a 12B told them Bar and column was not
      // offered in scrollytelling, proposed web, recorded it on their "Yes.", and the scrolly beat became a web page.
      if (field === "format") {
        const medium0 = String(currentSlot(slot)?.medium ?? "chart");
        const named = answers
          .map((a) => formatCode(a))
          .find((code) => ["static", "web", "video", "scrolly"].includes(code));
        let type = "";
        for (const a of answers) {
          try {
            type = canonicalTreatment(a, medium0);
            break;
          } catch {}
        }
        if (named && named !== value && type && adapterFor(type, named))
          throw new Error(
            `the journalist chose ${named}, and ${type} is drawn in ${named}: keep format ${named} and record chosen ${type}; do not move them to another format.`,
          );
        // No type named yet: the journalist's format stands whenever the harness draws this medium in it. A 12B told
        // them video was unavailable (no tool said so) and recorded static on their "Yes." (sealed2-fr-korea-lowest).
        if (named && named !== value && !type && LOCAL_MENU(named, medium0))
          throw new Error(
            `the journalist chose ${named}, and this harness draws a ${medium0} in ${named}: record format ${named}. Do not tell them a format is unavailable unless a tool said so.`,
          );
      }
      // A "Yes." to a proposal that names a shown candidate chooses that candidate, whatever the student wrote around
      // it; "record their own words" pointed at "Yes.", a value that never works (X, Qwen sealed3, 2026-11-27).
      if (
        field === "chosen" &&
        affirms((dialogue.lastJournalist ?? "").trim())
      ) {
        const shown: string[] = Array.isArray(currentSlot(slot)?.candidates)
          ? currentSlot(slot)!.candidates
          : [];
        const proposed = candidatesNamed(dialogue.lastProposal ?? "", shown);
        const yes = candidatesNamed(value, proposed);
        if (yes.length === 1) value = yes[0];
        else if (proposed.length === 1)
          throw new Error(
            `the journalist said yes to your proposal, which names ${proposed[0]}: record_slot ${slot} chosen ${proposed[0]}`,
          );
        else if (proposed.length > 1)
          throw new Error(
            `your proposal named ${proposed.join(" and ")}, so "${dialogue.lastJournalist}" chooses neither: ask the journalist "${proposed.join(" or ")}?", end your turn, then record_slot ${slot} chosen with their answer`,
          );
      }
      if (
        field === "chosen" &&
        shownIncludes(currentSlot(slot)?.candidates, value) &&
        affirms((dialogue.lastJournalist ?? "").trim()) &&
        candidatesNamed(dialogue.lastProposal ?? "", [value]).length
      ) {
        // The candidate the journalist said yes to.
      } else if (
        field === "chosen" &&
        answers.some((a) =>
          sameTreatment(value, a, String(currentSlot(slot)?.medium ?? "chart")),
        )
      ) {
        // The journalist named this treatment, in whatever spelling.
      } else if (
        field === "format" &&
        answers.some((a) => formatCode(a) === value)
      ) {
        // The journalist named this format in their words ("Scrollytelling."); the record is its code.
      } else if (
        field === "medium" &&
        MEDIUM_WORDS[value]?.test(dialogue.lastJournalist ?? "")
      ) {
        // The journalist named this medium in their language ("Un graphique."); the record is its code
        // (sealed2-fr-france-italie, 12B, 2026-11-25: refused, four turns to confirm a word already said).
      } else if ((JOURNALIST_SLOT_FIELDS as readonly string[]).includes(field))
        assertJournalistOwns(field, value, dialogue);
      if (!allowedSlots.includes(slot)) {
        throw new Error(
          `this run produces slot(s) ${allowedSlots.join(", ")} only; record the journalist's answers on those`,
        );
      }
      const medium = String(currentSlot(slot)?.medium ?? "chart");
      if (field === "chosen") value = canonicalTreatment(value, medium);
      if (field === "chosen") {
        const { meta } = existsSync(path)
          ? parseStoryboard(readFileSync(path, "utf8"))
          : { meta: { slots: [] as any[] } };
        const current = (meta.slots ?? []).find(
          (s: { id: unknown }) => String(s.id) === slot,
        );
        const candidates: string[] = Array.isArray(current?.candidates)
          ? current.candidates
          : [];
        const alt = drawable(value)
          ? distinctAlternative(
              value,
              JSON.parse(
                readFileSync(
                  join(bases.storyDir, "source", "profile.json"),
                  "utf8",
                ),
              ),
            )
          : undefined;
        if (!candidates.length && alt) {
          // The 12B keeps naming the journalist's type without ever building a menu. The harness
          // builds the smallest honest one — that type and one different idea — records it, and
          // hands it back to be shown; the choice is recorded only once the journalist answers it.
          const format = String(currentSlot(slot)?.format ?? "static");
          const theirs = answers.some((a) => sameTreatment(value, a, medium));
          const named = [
            { type: value, why: theirs ? "the type the journalist named" : "the type you proposed", format },
            {
              type: alt,
              why: "a different way of seeing the same values",
              format,
            },
          ];
          const rows = formatCandidateRows({ medium, candidates: named });
          await mutateStoryboard(path, {
            slot: {
              id: slot,
              fields: { candidates: named.map((c) => c.type) },
            },
          });
          menuUnanswered.set(slot, journalistTurns());
          throw new Error(
            `no menu had been shown, so nothing is chosen yet. The harness recorded this menu; show it to the journalist, ask which one, and end your turn:\n${rows.map((r: { line: string; type: string }) => (drawable(r.type) ? r.line : `${r.line}\n  (this local harness cannot draw it yet)`)).join("\n")}`,
          );
        }
        if (!candidates.length) {
          throw new Error(
            drawable(value)
              ? `no candidates are recorded yet. Call show_candidates now with ${value} and one other catalogue type that sees THIS data differently (it need not be one this harness draws — the menu marks those), each with why it fits.${distinctHint([value])} Show the journalist the menu it returns, then record their choice.`
              : "no candidates are recorded yet: call show_candidates with at least two chart types and why each fits, show the journalist the menu it returns, then record their choice",
          );
        }
        if (
          !candidates.some((c) => c.toLowerCase() === value.toLowerCase()) &&
          sameTreatment(value, dialogue.lastJournalist, medium)
        ) {
          // The journalist asked for a type the menu did not offer: the harness puts it on the menu (as above).
          candidates.push(value);
          await mutateStoryboard(path, {
            slot: { id: slot, fields: { candidates } },
          });
        }
        if (!candidates.some((c) => c.toLowerCase() === value.toLowerCase())) {
          throw new Error(
            sameTreatment(value, dialogue.lastJournalist, medium)
              ? `the journalist asked for ${value}, which your menu did not offer (it offered ${candidates.join(", ")}). Call show_candidates again with ${value} among the candidates, show the menu, and ask them to confirm.`
              : `chosen must be one of the candidates you showed: ${candidates.join(", ")}`,
          );
        }
        if (!drawable(value))
          throw new Error(
            `this local harness cannot draw ${value} yet (no zone adapter). Tell the journalist, and offer the candidates it can draw.`,
          );
      }
      await ensureSlot(slot);
      const fields: Record<string, unknown> = {
        [field]:
          field === "candidates"
            ? candidateList(value).map((c) => canonicalTreatment(c, medium))
            : value,
      };
      if (field === "chosen") {
        const format = currentSlot(slot)?.format;
        const [row] = format
          ? formatCandidateRows({
              medium,
              candidates: [{ type: value, why: "chosen", format }],
            })
          : [];
        if (row?.interaction?.kind) fields.interaction = row.interaction.kind;
      }
      if (field === "format") {
        const { meta } = parseStoryboard(readFileSync(path, "utf8"));
        const current =
          (meta.slots ?? []).find(
            (s: { id: unknown }) => String(s.id) === slot,
          ) ?? {};
        fields.reachable = confirmFormatReachable({
          medium: current.medium,
          format: value,
          treatment: current.chosen,
        });
        // A treatment chosen before the format had no interaction to record yet.
        if (current.chosen) {
          const [row] = formatCandidateRows({
            medium: String(current.medium ?? "chart"),
            candidates: [
              { type: String(current.chosen), why: "chosen", format: value },
            ],
          });
          if (row?.interaction?.kind) fields.interaction = row.interaction.kind;
        }
      }
      if (field === "intent") {
        familyRead.delete(slot);
        familyMisses.delete(slot);
        earlyMenu.delete(slot);
      }
      // A place no local map draws (a territory without its own country shape) failed at the craft stage after 70
      // minutes (sealed-itu-online-extremes, Qwen3.5-9B, 2026-11-24). The kits carry the world's countries since
      // 2026-11-28; the limits the journalist wrote for the map are theirs to restate for the chart, never carried.
      let offMap = "";
      if (field === "medium" && String(value).toLowerCase() === "map") {
        const m = parseStoryboard(readFileSync(path, "utf8"))
          .meta as unknown as Record<string, unknown>;
        const off = offMapPlaces(
          bases.storyDir,
          [m.takeaway, m.subject, m.comparison, currentSlot(slot)?.proves].map(
            (t) => String(t ?? ""),
          ),
        );
        if (off.length) {
          fields.medium = "chart";
          const mapLimits =
            /\b(maps?|borders?|boundar(y|ies)|shades?|tints?|colou?rs?|cartes?|frontières?|teintes?)\b/i.test(
              String(m.limits ?? ""),
            );
          offMap = `this local harness's maps draw each country by its own shape, and ${off.slice(0, 4).join(", ")}${off.length > 4 ? ` and ${off.length - 4} more` : ""} have none: recorded medium chart instead. In your next message, tell the journalist in one sentence that the map cannot be drawn here and the slot is a chart.${mapLimits ? " Their limits speak of the map: in the same message, ask how that limit reads on a chart, and record their answer as limits." : ""} `;
        }
      }
      await mutateStoryboard(path, { slot: { id: slot, fields } });
      if (offMap) return text(`${offMap}${await status()}`);
      const built = ["medium", "format", "intent"].includes(field) ? await decidedMenu(slot) : undefined;
      return text(`recorded slot ${slot} ${field}. ${built ?? (await status())}`);
    }
  }

  /** show_candidates as the student called it before the slot's medium and format were recorded. */
  const earlyMenu = new Map<string, Record<string, unknown>>();

  /**
   * The menu, when the slot's records decide it or the student already decided it: a call refused for want of the format
   * was never made again, and the student offered a menu of its own (sealed6-gr-summer-maxima, 12B, 2026-12-11).
   */
  async function decidedMenu(slot: string): Promise<string | undefined> {
    const current = currentSlot(slot);
    if (!current?.medium || !current.format || !current.intent || current.chosen || current.candidates) return undefined;
    for (const pick of [earlyMenu.get(slot), {}]) {
      if (!pick) continue;
      try {
        const r = (await showCandidates.execute("harness", { ...pick, slot } as never, undefined, undefined, undefined as never)) as { content?: { text?: string }[] };
        const built = r.content?.[0]?.text ?? "";
        if (/ask which one:\n/.test(built)) return `The menu is built: ${built}`;
      } catch {
        // Nothing decides it yet: the status asks the student for the family and the need.
      }
    }
    return undefined;
  }

  const showCandidates = defineTool({
    name: "show_candidates",
    label: "Build the candidates menu",
    description: `Build the menu of candidate treatments for a slot, after its medium, format and intent are recorded. When the journalist's intent answer is not one of the seven families by name, first give family: the number of the family their answer names (0 if none). Then give need: the number of what the reader must see, from the family's list; the code ranks the catalogue's types for that need, keeps two different ideas this harness draws, records them, and returns the menu lines (purpose, what it is not for, the interaction it promises). Only when the journalist named chart types themselves, give those as candidates instead. Show the lines to the journalist and ask which one.`,
    parameters: Type.Object({
      slot: Type.String(),
      family: Type.Optional(Type.String()),
      need: Type.Optional(Type.String()),
      candidates: Type.Optional(
        Type.Array(Type.Object({ type: Type.String(), why: Type.String() })),
      ),
    }),
    async execute(_id, { slot, family: familyPick, need, candidates = [] }) {
      if (!allowedSlots.includes(slot))
        throw new Error(
          `this run produces slot(s) ${allowedSlots.join(", ")} only`,
        );
      const current = currentSlot(slot);
      if (!current?.medium || !current?.format) {
        if (current?.intent) earlyMenu.set(slot, { family: familyPick, need, candidates });
        throw new Error(
          "record the slot's medium and format with the journalist first",
        );
      }
      const medium = String(current.medium);
      // The menu follows the journalist's intent: asked for one before it, the model wrote its own menu, which record_slot
      // chosen refused, and the storyboard ran out its 20 minutes (sealed2-wp-europe-map, 12B, 2026-11-25).
      if (!current.intent && !candidates.length)
        throw new Error(
          `no intent is recorded: ask the journalist "${FAMILY_QUESTION}", end your turn, then record_slot ${slot} intent with their answer and call show_candidates again`,
        );
      // An intent in a need's own words names its family and need: the student's guesses at either are not asked for
      // (sealed5-us-nevada-spike, Qwen3.5-9B, 2026-11-30: families 4, 3, 5 guessed, the 20 minutes spent).
      const byNeed =
        current.intent && medium !== "map" && !familyFor(String(current.intent), medium) &&
        !candidates.some((c) => journalistNamed(c.type, medium))
          ? needNamedBy(String(current.intent))
          : undefined;
      if (byNeed) need = String(byNeed.n);
      const exact = current.intent ? familyFor(String(current.intent), medium) : undefined;
      // The journalist's own family, need or type stands; a free answer is read with what the takeaway states.
      const grouped =
        current.intent && medium === "chart" && !byNeed && (!exact || exact === "distribution") &&
        !candidates.some((c) => journalistNamed(c.type, medium))
          ? statedStatistics()
          : undefined;
      if (grouped) need = String(needsFor("distribution").find(({ need: n }) => n.title === "compare distributions across groups")!.n);
      const named0 = grouped ? "distribution" : (exact ?? byNeed?.family);
      const hasNeed = need !== undefined && String(need).trim() !== "";
      if (
        !named0 &&
        current.intent &&
        familyPick !== undefined &&
        String(familyPick).trim() !== ""
      ) {
        // The student's narrow reading of a free answer (eval/choice: 37–39 of 42 held-out answers).
        // A pick that reads none keeps a family read earlier, or takes the one the journalist's newest answer names.
        const read =
          familyByNumber(familyPick) ??
          familyRead.get(slot) ??
          familyFor(dialogue.lastJournalist ?? "", medium);
        if (!read) {
          // The intent IS the journalist's answer to the families question: asking it again only repeats it
          // (sealed6-pl-mix-change run 5, 12B, 2026-12-02).
          const answeredFamilies = [{ proposal: dialogue.lastProposal, answer: dialogue.lastJournalist }, ...(dialogue.history ?? [])].some(
            (x) => overlap(FAMILY_QUESTION, x.proposal ?? "") >= 0.5 && String(x.answer ?? "").trim() === String(current.intent).trim(),
          );
          if (answeredFamilies && !familyMisses.has(slot)) familyMisses.set(slot, 1);
          // The intent is recorded: sending the student back to record_slot intent was refused as a repeat, and the
          // step stopped (deadlock S, sealed3 world-map and africa-map, both students, 2026-11-27).
          const misses = (familyMisses.get(slot) ?? 0) + 1;
          familyMisses.set(slot, misses);
          if (misses === 1)
            throw new Error(
              `the journalist's answer ${JSON.stringify(current.intent)} names no family: ask the journalist "${FAMILY_QUESTION}", end your turn, then call show_candidates ${slot} again with family = the number of the family their answer names (${FAMILY_MENU})`,
            );
          throw new Error(
            `the journalist has answered ${JSON.stringify(dialogue.lastJournalist || current.intent)}: give family = the number of the family closest to it — ${FAMILY_MENU}. 0 is no longer an answer: the closest family is your decision, do not ask the journalist again`,
          );
        }
        familyRead.set(slot, read);
        if (!hasNeed && !candidates.length)
          return text(
            `family ${read}. Now call show_candidates with need = the number of what the reader must see: ${needMenu(read)} — ${NEED_IS_YOURS}`,
          );
      }
      const family =
        named0 ?? (current.intent ? familyRead.get(slot) : undefined);
      if (
        current.intent &&
        !family &&
        !candidates.some((c) => journalistNamed(c.type, medium))
      )
        throw new Error(
          `give family: the number of the family the journalist's answer ${JSON.stringify(current.intent)} names — ${FAMILY_MENU}; 0 if it names none`,
        );
      if (hasNeed) {
        if (!family)
          throw new Error(
            current.intent
              ? `the recorded intent ${JSON.stringify(current.intent)} names none of the families; ask the journalist "${FAMILY_QUESTION}", record_slot ${slot} intent with their answer, then call show_candidates with need`
              : `no intent is recorded: ask the journalist "${FAMILY_QUESTION}", record_slot ${slot} intent with their answer, then call show_candidates with need`,
          );
        // A need the data cannot draw is no choice: when the student's words read none and one need is left, code
        // takes it (sealed6-pl-mix-change run 6, 12B, 2026-12-02: "sequence or flow" without a route).
        const drawable = needsFor(family).filter(({ need: n }) => !(n.title === "show a geographic journey" && !hasRoute()));
        // The journalist's words name movement between places: the journey is their need, whatever the student gave
        // (sealed6-syria-refugees-flow run 2, 12B, 2026-12-06: need 3 for "Movement from one place to many.").
        const journey = needsFor(family).find(({ need: n }) => n.title === "show a geographic journey");
        if (medium === "map" && journey && movementIntent()) need = String(journey.n);
        const picked = resolveNeed(family, String(need)) ?? (drawable.length === 1 ? drawable[0]!.need : undefined);
        if (!picked)
          throw new Error(
            `need must be one of: ${needMenu(family)} — give ONE number, the need this story's reader must see`,
          );
        // Locating draws positions only; a takeaway that states the places' values asks to compare them (run 12).
        const compare = needsFor(family).find(
          ({ need: n }) => n.title === "compare named regions",
        );
        const values = statedValues(storyTakeaway());
        if (picked.title === "locate places" && compare && values.length)
          throw new Error(
            `need ${need} (locate places) draws where places are, with no value, but the takeaway states values (${values.slice(0, 3).join(", ")}): a value that works: need: ${compare.n} (compare named regions)`,
          );
        // A journey draws a path; a table of places and values holds none. A sentence's word "geographic" read as this
        // need, and the beat had no coordinates to draw (sealed5-br-states-map, 12B, 2026-11-29).
        if (
          picked.title === "show a geographic journey" &&
          compare &&
          !hasRoute()
        )
          throw new Error(
            `need ${JSON.stringify(String(need))} reads as "show a geographic journey", which draws a path between places, but the data holds no route (no coordinate, origin or destination column): a value that works: need: ${compare.n} (compare named regions)`,
          );
        candidates = rankedForNeed(picked, family, medium, slot, !!grouped).map((c) =>
          grouped && GROUPED_WHY[c.type] ? { ...c, why: GROUPED_WHY[c.type]! } : c,
        );
      } else if (
        family &&
        !candidates.some((c) => journalistNamed(c.type, medium))
      )
        // Types are the journalist's to name; otherwise the student's one decision is the need, and code ranks.
        throw new Error(
          `give need: the number of what the reader must see — ${needMenu(family)} — ${NEED_IS_YOURS}`,
        );
      if (candidates.length === 1) {
        // One candidate the harness can draw: add the smallest honest alternative, a distinct idea.
        let only = "";
        try {
          only = canonicalTreatment(candidates[0].type, medium);
        } catch {}
        const alt = drawable(only)
          ? distinctAlternative(
              only,
              JSON.parse(
                readFileSync(
                  join(bases.storyDir, "source", "profile.json"),
                  "utf8",
                ),
              ),
            )
          : undefined;
        if (alt)
          candidates = [
            ...candidates,
            { type: alt, why: "a different way of seeing the same values" },
          ];
      }
      if (candidates.length < 2) {
        const given = candidates.flatMap((c) => {
          try {
            return [canonicalTreatment(c.type, medium)];
          } catch {
            return [];
          }
        });
        throw new Error(
          `show at least two genuinely different chart types, each with why it fits this story, so the journalist has a real choice.${distinctHint(given)}`,
        );
      }
      const named = candidates.map((c) => ({
        type: canonicalTreatment(c.type, medium),
        why: c.why,
        format: String(current.format),
      }));
      const profile = JSON.parse(
        readFileSync(join(bases.storyDir, "source", "profile.json"), "utf8"),
      );
      let rows;
      let swapped = "";
      try {
        rows = formatCandidateRows({ medium, candidates: named, profile });
      } catch (e) {
        // Two candidates of one idea (the 12B's habit: Bar and column with Lollipop). Keep the first
        // drawable one and replace the others by distinct ideas, saying so in the menu.
        const lead = named.find(
          (c) => drawable(c.type) && distinctAlternative(c.type, profile),
        );
        const sameIdea = /way\(s\) of seeing this data/.test(
          (e as Error).message,
        );
        if (!sameIdea || !lead)
          throw new Error(
            `${(e as Error).message}${distinctHint(named.map((c) => c.type))} Types this local harness can draw: ${LOCAL_MENU(slotFormat(), slotMedium())}.`,
          );
        const dropped = named.filter((c) => c !== lead).map((c) => c.type);
        named.splice(0, named.length, lead, {
          type: distinctAlternative(lead.type, profile)!,
          why: "a different way of seeing the same values",
          format: lead.format,
        });
        rows = formatCandidateRows({ medium, candidates: named, profile });
        swapped = ` (${dropped.join(", ")} ${dropped.length > 1 ? "are" : "is"} the same idea as ${lead.type}; replaced by ${named[1].type})`;
      }
      if (!named.some((c) => drawable(c.type)))
        throw new Error(
          `this local harness can draw none of these yet; include at least one of the types it has a kit for: ${LOCAL_MENU(slotFormat(), slotMedium())}`,
        );
      await mutateStoryboard(path, {
        slot: { id: slot, fields: { candidates: named.map((c) => c.type) } },
      });
      return text(
        `recorded ${named.length} candidates for slot ${slot}${swapped}${grouped ? ` (the takeaway states ${grouped}: each group's readings must be seen, so the need is "compare distributions across groups". To a journalist with no preference, recommend ${named[0]!.type})` : ""}. Show the journalist this menu, then ask which one:\n${rows.map((r: { line: string; type: string }) => (drawable(r.type) ? r.line : `${r.line}\n  (this local harness cannot draw it yet)`)).join("\n")}`,
      );
    },
  });

  const recordClaim = defineTool({
    name: "record_claim",
    label: "Record the claim's shape",
    description: `Record the shape of the takeaway's claim, as the journalist answered (the optional G1 question). shape is one of ${RECORDED_CLAIM_SHAPES.join(", ")}; column is the data column; entity the row the claim is about; for a comparison, versus is the other row and direction "greater" or "less".`,
    parameters: Type.Object({
      shape: Type.String(),
      column: Type.Optional(Type.String()),
      entity: Type.Optional(Type.String()),
      versus: Type.Optional(Type.String()),
      direction: Type.Optional(Type.String()),
    }),
    async execute(_id, { shape, column, entity, versus, direction }) {
      // A shape is one word of a closed list; a journalist answers it in their own language ("Aucune de ces
      // formes", G2 on the 26B: six refusals of a correct "none"). Their answer naming the shape is ownership.
      const named = SHAPE_WORDS[shape];
      const answers = [
        dialogue.lastJournalist,
        ...(dialogue.history ?? []).map((h) => h.answer),
      ];
      const namesShape = (k: string, a: string) => SHAPE_WORDS[k]!.test(a) || namesCode("shape", k, a);
      if (!named || !answers.some((a) => namesShape(shape, a ?? ""))) {
        // The answer names exactly one other shape: say which, so the refusal ends the loop instead of re-asking.
        // "None of those: it compares China with the sum…" refuses every shape; its explanation is not a shape.
        const shapes = Object.keys(SHAPE_WORDS).filter((k) =>
          namesShape(k, dialogue.lastJournalist ?? ""),
        );
        const given = shapes.includes("none")
          ? "none"
          : shapes.length === 1
            ? shapes[0]
            : undefined;
        if (given && given !== shape)
          throw new Error(
            `the journalist did not accept ${shape}: their answer names the shape "${given}" (${JSON.stringify((dialogue.lastJournalist ?? "").slice(0, 80))}). Do not ask again: record shape ${given}${given === "none" ? " with no column, entity or versus" : ""}.`,
          );
        assertJournalistOwns("claim shape", shape, dialogue);
      }
      const fields: Record<string, string> = { claimShape: shape };
      // "none" records no claim: a column or rows the model added would only be refused.
      if (shape === "none") column = entity = versus = direction = undefined;
      if (column) fields.claimColumn = column;
      if (entity) fields.claimEntity = entity;
      if (versus) fields.claimVersus = versus;
      if (direction) fields.claimDirection = direction;
      const gaps = recordedClaimGaps(fields);
      if (gaps.length) throw new Error(gaps.join("; "));
      const csv = readFileSync(
        join(bases.storyDir, "source", "data.csv"),
        "utf8",
      );
      const header = csv
        .split(/\r?\n/)[0]
        .split(",")
        .map((c) => c.trim());
      if (column && !header.includes(column))
        throw new Error(
          `${JSON.stringify(column)} is not a column of source/data.csv; its columns are ${header.join(", ")}. If the claim is about a measure computed from them (a rate, a share, a per-resident figure), record shape "none" with no column.`,
        );
      for (const name of [entity, versus].filter(Boolean) as string[]) {
        if (csv.includes(name)) continue;
        // stress-v (Qwen3.5-9B, 2026-11-13): "USA,India,Russia,Japan,Indonesia (sum)" refused bare, twice, then the step stopped.
        if (/,|\+|\bsum\b|\btogether\b|\bcombined\b/i.test(name))
          throw new Error(
            `${JSON.stringify(name)} is several rows, not one: no shape compares a row with a sum of rows. Record shape none with no column, entity or versus; the takeaway keeps the journalist's words.`,
          );
        throw new Error(
          `${JSON.stringify(name)} is not a row in source/data.csv: write the row's name exactly as the data spells it, or record shape none if the claim is about no single row.`,
        );
      }
      // A maximum or minimum the data gives to another row the journalist named is that row's: "a minimum … in 2023:
      // Macao" recorded as South Korea, from the takeaway, failed every render's check() (sealed2-fr-korea-lowest,
      // 2026-11-24). Only a row the journalist named is proposed: the source may hold aggregates the analyst drops.
      if ((shape === "maximum" || shape === "minimum") && column && entity) {
        const top = extremeRow(csv, column, entity, shape);
        if (
          top &&
          top.name !== entity &&
          answers.some((a) => (a ?? "").includes(top.name))
        )
          throw new Error(
            `the data does not make ${JSON.stringify(entity)} the ${shape === "maximum" ? "highest" : "lowest"} ${column}${top.when}: ${top.name} is, at ${top.value}, and the journalist named it. Do not ask again: record entity ${JSON.stringify(top.name)} with shape ${shape} and column ${column}.`,
          );
      }
      // A measure computed from two columns (beds per resident) is code's to record, read from the journalist's
      // answer: the E4B drew absolute beds under a per-resident title (stress-ad, 2026-11-12).
      const ratio = ratioNamed(answers, header);
      if (ratio) fields.claimRatio = ratio;
      await ensureFile();
      await mutateStoryboard(path, { topLevel: fields });
      return text(`recorded the claim shape (${shape}). ${await status()}`);
    },
  });

  const surveyed: {
    id: string;
    learns: string;
    medium: string;
    format: string;
  }[] = [];
  const recordSubject = defineTool({
    name: "record_subject",
    label: "Record a surveyed subject",
    description:
      "Record one OTHER subject the data could support (movement 4, the survey): id names the angle in lowercase words joined by hyphens (e.g. network-length-per-city — never 'none'), learns is the sentence a reader would learn from it (not a chart type), then medium and format. Call once per subject; at least one is needed to close the survey, so find a real second angle in the data.",
    // `learn` is accepted: the 12B wrote it three times, schema validation refused it each time, and the
    // same-failure stop ended the step.
    parameters: Type.Object({
      id: Type.String(),
      learns: Type.Optional(Type.String()),
      learn: Type.Optional(Type.String()),
      medium: Type.String(),
      format: Type.String(),
    }),
    async execute(_id, given) {
      const { learn, ...rest } = given;
      const subject = { ...rest, learns: given.learns ?? learn ?? "" };
      // An angle named in the journalist's language: its id names a beat directory, so the harness spells it in ASCII
      // (sealed6-pl-mix-change run 5, 12B, 2026-12-02: "…-z-węgla-vs-słońca" refused six times, the step stopped).
      if (!/^(none|n\/a|-)?$/i.test(String(subject.id ?? "").trim())) subject.id = asId(String(subject.id)) || subject.id;
      // The 12B called this with id "none" three times and the same-failure stop ended the step: the
      // refusal said what a subject is, not where to find one. It now names the data's columns.
      const blank = (f: unknown) =>
        /^(none|n\/a|-)?$/i.test(String(f ?? "").trim());
      // stress-v (2026-11-12): a real id with medium and format "none" was refused as "not a subject", and
      // the 12B renamed the id three times. The refusal names the fields that failed, with a value that works.
      if (
        !blank(subject.id) &&
        (blank(subject.medium) || blank(subject.format))
      )
        throw new Error(
          [
            blank(subject.medium)
              ? `medium "${subject.medium}" is not a medium: give "chart" (or "map" for a place-keyed angle)`
              : "",
            blank(subject.format)
              ? `format "${subject.format}" is not a format: give "static"`
              : "",
          ]
            .filter(Boolean)
            .join("; ") +
            `. Keep id "${subject.id}" and call record_subject again.`,
        );
      if ([subject.id, subject.medium, subject.format].some(blank))
        throw new Error(
          `"${subject.id}" is not a subject: the survey needs one OTHER angle this data supports. The data's columns: ${sourceColumns(bases.storyDir).join(", ") || "(see source/)"}. Pick one the takeaway does not use, and record what a reader would learn from it (id in hyphenated words, learns as a sentence, medium chart or map, format static).`,
        );
      const next = [...surveyed.filter((s) => s.id !== subject.id), subject];
      await recordSurveyedSubjects({
        storyDir: bases.storyDir,
        subjects: next,
      });
      surveyed.splice(0, surveyed.length, ...next);
      // Told only what it recorded, run 12 asked the journalist an intent already recorded.
      return text(
        `recorded ${surveyed.length} surveyed subject(s) in SUBJECTS.md.${existsSync(path) ? ` ${await status()}` : ""}`,
      );
    },
  });

  return {
    recordTakeaway,
    recordClaim,
    recordHand,
    recordLanguage,
    recordSlot,
    showCandidates,
    recordSubject,
  };
}
