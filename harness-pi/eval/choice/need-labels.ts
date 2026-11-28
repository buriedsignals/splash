// Need-pick labels (realignment plan 3.1). Tom's D1 data is not ours, so the rows are built here:
// 1. gen: the teacher reads one dataset (article opening + data profile) and writes takeaways the data supports, one
//    per need, each for a different need of the 20 in chart-choice.md. Same data, different needs: the hard negatives
//    the students' attractors (composition, before/after, rank) need.
// 2. label: two labellers, blind to the need a takeaway was written for, pick the need inside its family with the
//    probe's prompt (hier-probe.ts step 1). The teacher's own non-sealed sheets join the pool with no written-for need.
// A row is labelled when the writer and both labellers agree (or, for a sheet, both labellers); every other row goes
// to Rémy's review. Sealed stories are never read. Rows are split by dataset: the held-out stories' datasets and a
// fixed hash share of the rest are dev, never training.
//
//   bun harness-pi/eval/choice/need-labels.ts gen [--limit N] [--only slug,slug]
//   bun harness-pi/eval/choice/need-labels.ts label [--limit N]
//   bun harness-pi/eval/choice/need-labels.ts summary
import { createHash } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { FAMILIES, readNeeds } from "../../src/chart-choice.ts";

const H = join(import.meta.dir, "../..");
const CHECKOUT = join(H, "..");
const OUT = join(CHECKOUT, "training", "need-pick");
const CANDIDATES = join(OUT, "candidates.jsonl");
const LABELS = join(OUT, "labels.jsonl");
const PORT = process.env.SPLASH_PORT ?? "1337";
const TEACHER = "gemma-4-26b-a4b-it-optiq-4bit";
const SECOND = "qwen3.5-9b";
const HELDOUT = new Set([
  "r8-chart-static-german-road-deaths-by-mode",
  "real-gwis-wildfire-counts",
  "gx-connected-scatter",
  "gx-small-multiples",
  "stress-t-europe-recycling",
]);
const SEALED = new Set<string>(
  JSON.parse(readFileSync(join(CHECKOUT, "training", "sealed.json"), "utf8"))
    .stories,
);
const needs = readNeeds();
const arg = (k: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : undefined;
};

/** Dev or train, by dataset: a held-out story's dataset is dev, and so is one in five of the rest by a fixed hash. */
export function splitOf(slug: string): "dev" | "train" {
  if (HELDOUT.has(slug)) return "dev";
  return createHash("sha256").update(slug).digest()[0] % 5 === 0
    ? "dev"
    : "train";
}

/** The families a need belongs to (need 7 is in two, need 20 in two). */
export const familiesOf = (n: number) =>
  Object.entries(FAMILIES)
    .filter(([, ns]) => ns.includes(n))
    .map(([f]) => f);

function datasets(): string[] {
  return readdirSync(join(CHECKOUT, "stories"))
    .filter((s) => !SEALED.has(s) && !s.startsWith("sealed-"))
    .filter((s) =>
      existsSync(join(CHECKOUT, "stories", s, "source", "data.csv")),
    )
    .sort();
}

/** One line a labeller reads: rows, and each column with its distinct-value count and a few examples. */
export function dataLine(csv: string): string {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  const split = (l: string) =>
    l
      .match(/("([^"]|"")*"|[^,]*)(,|$)/g)!
      .map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""));
  const head = split(lines[0]).filter(
    (h, i, a) => h !== "" || i < a.length - 1,
  );
  const rows = lines.slice(1).map(split);
  const cols = head.map((h, i) => {
    const vals = [
      ...new Set(
        rows.map((r) => r[i]).filter((v) => v !== undefined && v !== ""),
      ),
    ];
    return `${h} (${vals.length} distinct, e.g. ${vals.slice(0, 3).join(" / ")})`;
  });
  return `${rows.length} rows; columns: ${cols.join("; ")}`;
}

// score --greedy: temperature 0, so two arms differ by their weights and not by the draw.
const GREEDY = process.argv.includes("--greedy");
// score --think: Qwen reasons before it picks, at Qwen's own thinking sampling (greedy decoding loops in thinking mode).
const THINK = process.argv.includes("--think");
let timedOut = 0;

async function ask(
  model: string,
  prompt: string,
  maxTokens: number,
): Promise<string> {
  const qwen = model.includes("qwen");
  const body: Record<string, unknown> = {
    model,
    messages: [{ role: "user", content: prompt }],
    max_tokens: maxTokens,
    temperature: THINK ? 0.6 : GREEDY ? 0 : qwen ? 0.7 : 1,
    top_p: THINK ? 0.95 : qwen ? 0.8 : 0.95,
  };
  // Every arm, not only Qwen: optiq serve starts Gemma 4 in thinking mode, and a 200-token pick then ends inside
  // its reasoning with no answer (0/141 on dev, 2026-11-21).
  body.chat_template_kwargs = { enable_thinking: THINK };
  let r: Response;
  try {
    r = await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300_000),
    });
  } catch (e) {
    // A thinking pick that runs past the deadline has given no answer: a miss, counted, not the end of the pass
    // (Qwen --think on dev, 2026-11-28, crashed the whole score on one row).
    if (!THINK || (e as Error).name !== "TimeoutError") throw e;
    timedOut++;
    return "";
  }
  const j = (await r.json()) as {
    choices?: { message: { content: string } }[];
  };
  return (j.choices?.[0]?.message?.content ?? "").replace(/[\s\S]*<\/think>/, "");
}

const jsonIn = (s: string) => {
  try {
    return JSON.parse((s.match(/[[{][\s\S]*[\]}]/) ?? ["null"])[0]);
  } catch {
    return null;
  }
};

const read = (p: string) =>
  existsSync(p)
    ? readFileSync(p, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

export interface Candidate {
  id: string;
  dataset: string;
  split: "dev" | "train";
  source: "written" | "sheet";
  takeaway: string;
  data: string;
  written?: number;
}

const NEED_LIST = needs.map((n, i) => `${i + 1}. ${n.title}`).join("\n");

async function gen() {
  mkdirSync(OUT, { recursive: true });
  const done = new Set(read(CANDIDATES).map((c: Candidate) => c.dataset));
  const only = arg("--only")?.split(",");
  const todo = datasets()
    .filter((d) => !done.has(d) && (!only || only.includes(d)))
    .slice(0, Number(arg("--limit") ?? 1e9));
  for (const d of todo) {
    const src = join(CHECKOUT, "stories", d, "source");
    const data = dataLine(readFileSync(join(src, "data.csv"), "utf8"));
    const article = readFileSync(join(src, "article.md"), "utf8").slice(
      0,
      1200,
    );
    const prompt = `You are a data journalist. Below is the opening of an article and the profile of its dataset.

Article (opening):
${article}

Data: ${data}

What a chart can make the reader see (numbered):
${NEED_LIST}

Write up to five one-sentence takeaways a journalist could publish from THIS data, each one for a DIFFERENT number
above. Only numbers the data really supports (the columns must hold what the sentence states; no invented figures:
use figures only if the article states them, otherwise state the pattern without numbers). Write them in the
article's language. Include at least one where the obvious reading would be "compare composition",
"compare before and after" or "rank one value per category" but the sentence needs another number, if the data
allows it.
Answer only JSON: [{"need": <number>, "takeaway": "<sentence>"}]`;
    const out = jsonIn(await ask(TEACHER, prompt, 1500));
    const list = Array.isArray(out) ? out : [];
    let k = 0;
    for (const x of list) {
      const n = Number(x?.need);
      if (
        !Number.isInteger(n) ||
        n < 1 ||
        n > needs.length ||
        typeof x?.takeaway !== "string"
      )
        continue;
      const c: Candidate = {
        id: `${d}#w${k++}`,
        dataset: d,
        split: splitOf(d),
        source: "written",
        takeaway: x.takeaway.trim(),
        data,
        written: n,
      };
      appendFileSync(CANDIDATES, `${JSON.stringify(c)}\n`);
    }
    // The dataset's own sheets (non-sealed): real takeaways, with no written-for need.
    const seen = new Set<string>();
    for (const f of readdirSync(join(H, "eval", "sheets")).filter(
      (f) => f.startsWith(d) && f.endsWith(".json"),
    )) {
      const t = JSON.parse(
        readFileSync(join(H, "eval", "sheets", f), "utf8"),
      ).takeaway;
      if (typeof t !== "string" || seen.has(t)) continue;
      seen.add(t);
      appendFileSync(
        CANDIDATES,
        `${JSON.stringify({ id: `${d}#s${seen.size - 1}`, dataset: d, split: splitOf(d), source: "sheet", takeaway: t, data } satisfies Candidate)}\n`,
      );
    }
    console.log(`${d}: ${k} written, ${seen.size} from sheets`);
  }
}

/** The probe's step-1 prompt (hier-probe.ts), the family given, the need menu numbered inside it. */
export function needPrompt(
  takeaway: string,
  data: string,
  family: string,
): string {
  const opts = FAMILIES[family];
  return `Takeaway: ${takeaway}\nData: ${data}\nThe journalist said the chart is about: ${family}.\n\nWhat must the reader see? Pick ONE:\n${opts.map((n, i) => `${i + 1}. ${needs[n - 1].title}`).join("\n")}\nAnswer only JSON: {"pick": <number>}`;
}

async function pick(
  model: string,
  takeaway: string,
  data: string,
  family: string,
): Promise<number | null> {
  const a = jsonIn(await ask(model, needPrompt(takeaway, data, family), THINK ? 4096 : 200));
  return FAMILIES[family][Number(a?.pick) - 1] ?? null;
}

/** A sheet's family: the one the teacher names for it (the journalist's answer in a run). */
async function familyOf(c: Candidate): Promise<string | null> {
  const menu = Object.keys(FAMILIES);
  const a = jsonIn(
    await ask(
      TEACHER,
      `Takeaway: ${c.takeaway}\nData: ${c.data}\n\nWhich family is this chart? Pick ONE:\n${menu.map((f, i) => `${i + 1}. ${f}`).join("\n")}\nAnswer only JSON: {"pick": <number>}`,
      200,
    ),
  );
  return menu[Number(a?.pick) - 1] ?? null;
}

// One model per pass: Osaurus swaps the loaded model on every alternation, about a minute each (pilot, 2026-11-20).
const TEACHER_PASS = join(OUT, "teacher-pass.jsonl");

async function label() {
  const done = new Set(read(LABELS).map((l: { id: string }) => l.id));
  const todo = (read(CANDIDATES) as Candidate[])
    .filter((c) => !done.has(c.id))
    .slice(0, Number(arg("--limit") ?? 1e9));
  const passed = new Map(
    read(TEACHER_PASS).map((r: { id: string }) => [r.id, r] as const),
  );
  for (const c of todo.filter((c) => !passed.has(c.id))) {
    const family = c.written ? familiesOf(c.written)[0] : await familyOf(c);
    const teacher = family
      ? await pick(TEACHER, c.takeaway, c.data, family)
      : null;
    const r = { id: c.id, family, teacher };
    passed.set(c.id, r);
    appendFileSync(TEACHER_PASS, `${JSON.stringify(r)}\n`);
  }
  for (const c of todo) {
    const { family, teacher } = passed.get(c.id) as unknown as {
      family: string | null;
      teacher: number | null;
    };
    if (!family) continue;
    const second = await pick(SECOND, c.takeaway, c.data, family);
    const votes = [teacher, second, ...(c.written ? [c.written] : [])];
    const agreed = teacher !== null && votes.every((v) => v === teacher);
    const row = {
      ...c,
      family,
      teacher,
      second,
      label: agreed ? teacher : null,
      review: !agreed,
    };
    appendFileSync(LABELS, `${JSON.stringify(row)}\n`);
    console.log(
      `${agreed ? "ok    " : "review"} ${c.id} written=${c.written ?? "-"} teacher=${teacher} second=${second}`,
    );
  }
}

// Rémy's review of the rows the votes did not settle: one page on the loopback address, one click per row.
const REVIEW = join(OUT, "review.jsonl");
const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );

/** The label a row ends with: its votes' agreement, or Rémy's decision (0 discards the row). */
type Decision = { id: string; need: number; by?: string };
/** Rémy's decisions carry no `by`; a model's (the 26B pass of 2026-11-20) carries its name and is only a hint. */
const byRemy = (d: Decision) => !d.by;

/** The need a reviewed row ends with: Rémy's last decision, else the model's, else none. */
export function settledNeed(id: string, decisions: Decision[]): number | undefined {
  const mine = decisions.filter((d) => d.id === id);
  return (mine.filter(byRemy).at(-1) ?? mine.at(-1))?.need;
}

/** What a model chose for a row Rémy has not ruled on, shown on the page, never closing the row. */
export function hintOf(id: string, decisions: Decision[]): number | undefined {
  return decisions.filter((d) => d.id === id && !byRemy(d)).at(-1)?.need;
}

/** The rows still waiting for Rémy: flagged for review, and not yet decided by him. */
export function openForReview<R extends { id: string; review?: boolean }>(rows: R[], decisions: Decision[]): R[] {
  const ruled = new Set(decisions.filter(byRemy).map((d) => d.id));
  return rows.filter((r) => r.review && !ruled.has(r.id));
}

export function finalLabels() {
  const decisions: Decision[] = read(REVIEW);
  const ruled = new Set(decisions.filter(byRemy).map((d) => d.id));
  return read(LABELS)
    .map((r) => ({
      ...r,
      label: r.label ?? settledNeed(r.id, decisions) ?? null,
      reviewed: ruled.has(r.id),
    }))
    .filter((r) => r.label);
}

// The review page is read by Rémy in French; the student's prompts keep chart-choice.md's English titles.
const NEED_FR = [
  "classer ou comparer une valeur par catégorie",
  "comparer plusieurs séries entre catégories",
  "montrer l'écart entre exactement deux valeurs",
  "montrer une tendance mesurée dans le temps",
  "comparer avant et après",
  "montrer un classement qui évolue dans le temps",
  "montrer deux mesures qui évoluent ensemble",
  "montrer un rythme quotidien ou une saisonnalité",
  "montrer la forme d'une distribution continue",
  "comparer des distributions entre groupes",
  "montrer une association, une corrélation ou un profil multivarié",
  "montrer un écart à une référence ou à un objectif",
  "montrer l'équilibre d'une échelle de sondage ordonnée",
  "expliquer un tout à un moment donné",
  "comparer des compositions entre groupes ou dans le temps",
  "expliquer une séquence, une durée ou un flux",
  "localiser des lieux",
  "comparer des régions nommées",
  "montrer une concentration spatiale ou un champ continu",
  "montrer un trajet géographique",
];
const FAMILY_FR: Record<string, string> = {
  "comparison between categories": "comparaison entre catégories",
  "change over time": "évolution dans le temps",
  distribution: "distribution",
  "relationship between measures": "relation entre mesures",
  "part-to-whole": "partie d'un tout",
  "sequence or flow": "séquence ou flux",
  location: "localisation",
};

function review() {
  const page = () => {
    const decisions: Decision[] = read(REVIEW);
    const open = openForReview(read(LABELS), decisions);
    const cards = open
      .map((r) => {
        const opts = FAMILIES[r.family]
          .map((n: number) => {
            const who = [
              r.written === n ? "auteur" : "",
              r.teacher === n ? "26B" : "",
              r.second === n ? "Qwen" : "",
              hintOf(r.id, decisions) === n ? "<b>choix provisoire du 26B</b>" : "",
            ]
              .filter(Boolean)
              .join(", ");
            return `<button name="need" value="${n}">${n}. ${esc(NEED_FR[n - 1])}${who ? ` <small>(${who})</small>` : ""}</button>`;
          })
          .join("");
        return `<form method="post" action="/decide"><input type="hidden" name="id" value="${esc(r.id)}">
<p><b>${esc(r.takeaway)}</b></p><p class="d">${esc(r.dataset)} — ${esc(FAMILY_FR[r.family] ?? r.family)} — ${esc(r.data.slice(0, 300))}</p>
${opts}<button name="need" value="0" class="x">écarter (phrase mauvaise ou ambiguë)</button></form>`;
      })
      .join("\n");
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Revue des besoins</title><style>body{font:16px/1.45 system-ui,sans-serif;max-width:900px;margin:0 auto;padding:16px;background:#fafaf7;color:#1a1a1a}
form{border-top:1px solid #ccc;padding:12px 0}button{display:block;width:100%;text-align:left;font:inherit;margin:4px 0;padding:6px 10px}
.d{color:#555;font-size:13px}.x{color:#a00}small{color:#555}</style></head><body>
<h1>${open.length} phrases à trancher</h1><p>Pour chaque phrase : que doit voir le lecteur ? Entre parenthèses, qui a choisi ce besoin (auteur = le professeur qui a écrit la phrase).</p>${cards}</body></html>`;
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: Number(arg("--port") ?? 0),
    async fetch(req) {
      const url = new URL(req.url);
      if (req.method === "POST" && url.pathname === "/decide") {
        const f = await req.formData();
        const id = String(f.get("id") ?? "");
        const need = Number(f.get("need"));
        if (read(LABELS).some((r) => r.id === id) && Number.isInteger(need))
          appendFileSync(REVIEW, `${JSON.stringify({ id, need })}\n`);
        return Response.redirect("/", 303);
      }
      return new Response(page(), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    },
  });
  console.log(`review page: http://127.0.0.1:${server.port}/`);
}

/**
 * A train-split dataset held out of training to pick the checkpoint by (`score --split valid`), by a second hash byte.
 * One in five held 10 rows on 2026-11-28, too few to pick on, so the pick fell to dev; one in four holds about 50.
 */
export function isValid(dataset: string): boolean {
  return createHash("sha256").update(dataset).digest()[1] % 4 === 0;
}

/**
 * The adapter's data, in mlx-lm chat format: the exact prompt the probe and the narrow call send, the in-family pick as
 * the answer. train.jsonl and valid.jsonl come from the train split only (valid: see isValid), so the dev split stays
 * unseen by training and by checkpoint selection, and 3.3 scores on it.
 */
export function sftRows(
  rows: {
    dataset: string;
    split: string;
    takeaway: string;
    data: string;
    family: string;
    label: number;
  }[],
) {
  const out = { train: [] as string[], valid: [] as string[] };
  for (const r of rows.filter((r) => r.split === "train")) {
    const k = FAMILIES[r.family].indexOf(r.label) + 1;
    if (!k) continue;
    const line = JSON.stringify({
      messages: [
        { role: "user", content: needPrompt(r.takeaway, r.data, r.family) },
        { role: "assistant", content: JSON.stringify({ pick: k }) },
      ],
    });
    (isValid(r.dataset)
      ? out.valid
      : out.train
    ).push(line);
  }
  return out;
}

function exportSft() {
  const dir = join(OUT, "sft");
  mkdirSync(dir, { recursive: true });
  const { train, valid } = sftRows(finalLabels());
  writeFileSync(join(dir, "train.jsonl"), `${train.join("\n")}\n`);
  writeFileSync(join(dir, "valid.jsonl"), `${valid.join("\n")}\n`);
  console.log(`sft: ${train.length} train, ${valid.length} valid -> ${dir}`);
}

/**
 * 3.3: one student (with or without the adapter, whatever SPLASH_PORT serves) against the settled labels of one split,
 * at the arm's own sampling. Prints the share it gets right and where its misses land.
 */
async function score() {
  const model = arg("--model");
  if (!model)
    throw new Error("score needs --model <id as the server names it>");
  const split = arg("--split") ?? "dev";
  // --gold written: the unsettled rows, scored against the need the teacher wrote each one for (a weaker gold than
  // Rémy's, independent of the second labeller's vote).
  const rows =
    arg("--gold") === "written"
      ? read(LABELS)
          .filter((r) => r.split === split && r.review && r.written)
          .map((r) => ({ ...r, label: r.written }))
      : finalLabels().filter(
          (r) =>
            (split === "valid" ? r.split === "train" && isValid(r.dataset) : r.split === split) &&
            (!process.argv.includes("--hard") || r.reviewed),
        );
  let right = 0;
  let hardRight = 0;
  const misses: Record<string, number> = {};
  for (const r of rows) {
    const got = await pick(model, r.takeaway, r.data, r.family);
    if (got === r.label) {
      right++;
      if (r.reviewed) hardRight++;
    } else if (process.argv.includes("--show-easy") && !r.reviewed)
      console.log(`  easy miss ${r.label}->${got}: ${r.takeaway}`);
    if (got !== r.label) misses[`${r.label}->${got}`] = (misses[`${r.label}->${got}`] ?? 0) + 1;
  }
  console.log(
    `${model} on ${split}: ${right}/${rows.length} (${Math.round((100 * right) / rows.length)} %)`,
  );
  const hard = rows.filter((r) => r.reviewed).length;
  if (hard) console.log(`  of which settled in review: ${hardRight}/${hard}`);
  if (timedOut) console.log(`  of which timed out (no answer, scored as a miss): ${timedOut}`);
  console.log(
    "misses (gold->pick):",
    Object.entries(misses).sort((a, b) => b[1] - a[1]),
  );
}

function summary() {
  const rows = read(LABELS);
  const by = (f: (r: any) => string) =>
    rows.reduce(
      (m: Record<string, number>, r) => ((m[f(r)] = (m[f(r)] ?? 0) + 1), m),
      {},
    );
  console.log({
    rows: rows.length,
    labelled: rows.filter((r) => r.label).length,
    review: rows.filter((r) => r.review).length,
  });
  console.log(
    "by split/labelled:",
    by((r) => `${r.split}/${r.label ? "label" : "review"}`),
  );
  console.log(
    "label need:",
    by((r) => String(r.label ?? "-")),
  );
  const w = rows.filter((r) => r.written);
  console.log(`after review: ${finalLabels().length} labelled rows`);
  console.log(
    `written: teacher agrees ${w.filter((r) => r.teacher === r.written).length}/${w.length}, second ${w.filter((r) => r.second === r.written).length}/${w.length}`,
  );
}

if (import.meta.main) {
  const cmd = process.argv[2];
  if (cmd === "gen") await gen();
  else if (cmd === "label") await label();
  else if (cmd === "summary") summary();
  else if (cmd === "review") review();
  else if (cmd === "export") exportSft();
  else if (cmd === "score") await score();
  else
    console.log("usage: need-labels.ts gen|label|review|export|score|summary");
}
