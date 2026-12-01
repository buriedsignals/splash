// A run scored from what it left on disk: the story directory (where whereIs says it got to) and
// the owner sessions (what the model did on the way). Nothing here trusts the model's own account.
// Metrics are KTD11's; the release rule is R20/AE4: completions first, then gate refusals, and a
// tie ships the stock model.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseStoryboard } from "../../skills/splash/scripts/gate-contract.mjs";
import { whereIs } from "../../skills/splash/scripts/where.mjs";
import { deliveryClosed } from "../../skills/deliver/scripts/another-format.mjs";
import { svgFacts } from "../src/tools/review.ts";
import { renderTruthRead } from "../src/figure-attribution.ts";
import { checkRenderDir } from "./visual-checks.ts";
import { subjectContextOf } from "./semantic-checks.ts";
import { type CapHits, classifyRefusal, type RefusalMix, reportCapHits } from "./refusal-class.ts";

/** Tools whose refusal is a gate holding: the journalist-owned records and the delivery steps. */
const GATE_TOOLS =
  /^(record_takeaway|record_claim|record_hand|record_language|record_slot|show_candidates|record_subject|propose_palette|record_palette|materialise|record_closing)$/;
const WRITE_TOOLS = /^(write_file|edit_file)$/;

export interface FailurePoint {
  owner: string;
  turn: number;
  tool: string;
  error: string;
}

export interface RunScore {
  story: string;
  phase: string;
  completed: boolean;
  gateRefusals: number;
  toolErrors: number;
  turns: number;
  seconds: number;
  /** Craft sessions whose last write is not followed by a look (AE5). */
  craftWithoutLook: string[];
  failures: FailurePoint[];
  /** Wall-clock seconds per owner session, to see where a run's time goes. */
  phaseSeconds: Record<string, number>;
  /** U5: each errored tool result by how much it told the model (A field + value or next step, B field only, C raw). */
  refusals: RefusalMix;
  /** U5: sessions the run report records as stopped on a time, round or tool-call cap, by phase. */
  capHits: CapHits;
  /** The pre-R1 reading (R2): the first beat draws the journalist's takeaway as its headline, and the credit. */
  faithfulHeadline: { headline: boolean; credit: boolean };
  /** R1: headline and credit drawn, every stated figure true to its place and time, no visual blocker, all checked. */
  faithful: boolean;
  defects: Defect[];
  /** Checks that could not run on what the run left, so the run cannot be called faithful. */
  notRescorable: string[];
}

export type Defect = { beat: string; kind: string; detail: string; blocking: boolean };

/** The defect kinds that make a run unfaithful (plan U4); any other finding is advisory. */
export const BLOCKING = new Set([
  "misattributed",
  "invented",
  "collision",
  "clipped",
  "empty-frame",
  "no-render",
  "accent-off-subject",
  "gap-drawn",
  "subject-unmarked",
]);

/**
 * Where a run's story files, beats and renders sit. A live run keeps renders inside each beat; a kept run
 * (run-eval's evaluate()) flattens them to renders/<beat>/ beside beats/<beat>/, story files at its root.
 */
export type RunLayout = { storyDir: string; beats: string[]; beatDir: (b: string) => string; rendersDir: (b: string) => string };

const dirsIn = (dir: string) =>
  existsSync(dir) ? readdirSync(dir).filter((d) => !d.startsWith(".") && statSync(join(dir, d)).isDirectory()) : [];

export function liveLayout(storyDir: string): RunLayout {
  return {
    storyDir,
    beats: dirsIn(join(storyDir, "beats")).sort(),
    beatDir: (b) => join(storyDir, "beats", b),
    rendersDir: (b) => join(storyDir, "beats", b, "renders"),
  };
}

export function keptLayout(keepDir: string): RunLayout {
  return {
    storyDir: keepDir,
    beats: [...new Set([...dirsIn(join(keepDir, "beats")), ...dirsIn(join(keepDir, "renders"))])].sort(),
    beatDir: (b) => join(keepDir, "beats", b),
    rendersDir: (b) => join(keepDir, "renders", b),
  };
}

/** Every beat's figures against data.json (U1) and its delivered picture against the story (U2, U3). */
export async function renderDefects(layout: RunLayout): Promise<{ defects: Defect[]; notRescorable: string[] }> {
  const defects: Defect[] = [];
  const notRescorable: string[] = [];
  for (const beat of layout.beats) {
    const truth = await renderTruthRead(layout.beatDir(beat));
    if (truth === null) notRescorable.push(`beat ${beat}: figures unchecked, beat.mjs or data.json missing or unreadable`);
    for (const t of truth ?? [])
      defects.push({
        beat,
        kind: t.kind,
        detail: `${t.path} "${t.figure}"${t.place ? ` for ${t.place}` : ""}${t.time ? ` at ${t.time}` : ""}${t.expected?.length ? `, data holds ${t.expected.join(" / ")}` : ""}`,
        blocking: BLOCKING.has(t.kind),
      });
    const subject = subjectContextOf(layout.storyDir, beat);
    if (!subject) notRescorable.push(`beat ${beat}: subject checks skipped, STORYBOARD.md, PALETTE.md accent or data.json missing`);
    for (const v of await checkRenderDir(layout.rendersDir(beat), subject ?? undefined))
      defects.push({ beat, kind: v.kind, detail: `${v.where ? `[${v.where}] ` : ""}${v.detail}`, blocking: BLOCKING.has(v.kind) });
  }
  return { defects, notRescorable };
}

/** R1 over a run's layout; faithfulHeadline keeps the old first-beat reading beside it (R2). */
export async function runFidelity(
  layout: RunLayout,
  journalistTakeaway?: string,
): Promise<Pick<RunScore, "faithfulHeadline" | "faithful" | "defects" | "notRescorable">> {
  const faithfulHeadline = fidelity(layout, journalistTakeaway);
  const credits = layout.beats.map((b) => drawnCredit(layout, b));
  const { defects, notRescorable } = await renderDefects(layout);
  return {
    faithfulHeadline,
    faithful:
      faithfulHeadline.headline &&
      faithfulHeadline.credit &&
      credits.every(Boolean) &&
      !defects.some((d) => d.blocking) &&
      notRescorable.length === 0,
    defects,
    notRescorable,
  };
}

/**
 * Whether the newest render of the first beat draws the takeaway as its headline and the credit. With the journalist's
 * own takeaway (the sheet's), the recorded one must be it: a yes to the desk's reading recorded as the takeaway and
 * drawn as the headline is faithful to the record, not to the journalist (sealed3-ur-china-india, 12B, 2026-11-27).
 */
export function fidelity(at: string | RunLayout, journalistTakeaway?: string): { headline: boolean; credit: boolean } {
  const none = { headline: false, credit: false };
  const layout = typeof at === "string" ? liveLayout(at) : at;
  const meta = storyMeta(layout);
  const beat = layout.beats[0];
  if (!meta || !beat) return none;
  const drawn = drawnText(layout, beat);
  if (drawn === null) return none;
  return {
    headline: Boolean(meta.takeaway) && drawn.includes(norm(meta.takeaway)) && (journalistTakeaway === undefined || norm(meta.takeaway) === norm(journalistTakeaway)),
    credit: Boolean(meta.credit) && drawn.includes(norm(meta.credit)),
  };
}

const norm = (t: string) => String(t ?? "").replace(/\s+/g, " ").trim().replace(/[.。]$/, "");

function storyMeta(layout: RunLayout): Record<string, string> | null {
  const sb = join(layout.storyDir, "STORYBOARD.md");
  return existsSync(sb) ? (parseStoryboard(readFileSync(sb, "utf8")).meta as unknown as Record<string, string>) : null;
}

/** The words of a beat's newest still or page, or null when it delivered neither. */
function drawnText(layout: RunLayout, beat: string): string | null {
  const renders = layout.rendersDir(beat);
  if (!existsSync(renders)) return null;
  const svg = readdirSync(renders)
    .filter((f) => f.endsWith(".svg") || f.endsWith(".html"))
    .sort((a, b) => statSync(join(renders, b)).mtimeMs - statSync(join(renders, a)).mtimeMs)[0];
  return svg ? svgFacts(readFileSync(join(renders, svg), "utf8")).texts.join(" ").replace(/\s+/g, " ") : null;
}

/** Every beat carries the story's credit, not only the first. */
function drawnCredit(layout: RunLayout, beat: string): boolean {
  const credit = storyMeta(layout)?.credit;
  const drawn = drawnText(layout, beat);
  return Boolean(credit) && drawn !== null && drawn.includes(norm(credit!));
}

interface Entry {
  type: string;
  timestamp?: string;
  message?: {
    role: string;
    toolName?: string;
    isError?: boolean;
    content?: unknown;
  };
}

function sessionFiles(dir: string): { owner: string; path: string }[] {
  if (!existsSync(dir)) return [];
  const out: { owner: string; path: string }[] = [];
  for (const owner of readdirSync(dir)) {
    for (const slot of readdirSync(join(dir, owner))) {
      const slotDir = join(dir, owner, slot);
      if (!statSync(slotDir).isDirectory()) continue;
      for (const f of readdirSync(slotDir)
        .filter((f) => f.endsWith(".jsonl"))
        .sort())
        out.push({ owner, path: join(slotDir, f) });
    }
  }
  return out;
}

const textOf = (content: unknown) =>
  Array.isArray(content)
    ? content.map((c: { text?: string }) => c.text ?? "").join("")
    : String(content ?? "");

const toolCallsOf = (content: unknown): string[] =>
  Array.isArray(content)
    ? content
        .filter((c: { type?: string }) => c.type === "toolCall")
        .map((c: { name?: string }) => String(c.name))
    : [];

/**
 * Splash's G4 check reopens delivery once the closing answers are recorded (their receipts are
 * digested as "pending" at materialise time), so a delivered story can read "delivery" forever; it
 * is complete when every export has its hand-over and both closing offers are answered.
 */
async function deliveredAndClosed(storyDir: string): Promise<boolean> {
  const exportRoot = join(storyDir, "export");
  if (!existsSync(exportRoot)) return false;
  const exports = readdirSync(exportRoot).filter((d) => !d.startsWith("."));
  if (!exports.length) return false;
  for (const name of exports) {
    const dir = join(exportRoot, name);
    if (!existsSync(join(dir, "HANDOVER.md"))) return false;
    const d = await deliveryClosed(dir);
    if (!d.closed || d.answer === "pending" || d.subjects === "pending") return false;
  }
  return true;
}

/** The journalist's takeaway in a scripted sheet, when the run had one. */
export function sheetTakeaway(sheet: string): string | undefined {
  if (!existsSync(sheet)) return undefined;
  const takeaway = JSON.parse(readFileSync(sheet, "utf8")).takeaway;
  return typeof takeaway === "string" && takeaway.trim() ? takeaway : undefined;
}

export async function scoreRun(root: string, story: string, sheet = join(import.meta.dirname, "sheets", `${story}.json`)): Promise<RunScore> {
  const storyDir = join(root, "stories", story);
  const state = await whereIs(storyDir);
  const files = sessionFiles(join(root, ".splash-harness", "sessions", story));
  let gateRefusals = 0;
  let toolErrors = 0;
  let turns = 0;
  let first = Infinity;
  let last = -Infinity;
  const craftWithoutLook: string[] = [];
  const failures: FailurePoint[] = [];
  const phaseSeconds: Record<string, number> = {};
  const refusals: RefusalMix = { a: 0, b: 0, c: 0 };

  for (const { owner, path } of files) {
    const entries: Entry[] = readFileSync(path, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    let lastWrite = -1;
    let lastLook = -1;
    let turn = 0;
    entries.forEach((e, i) => {
      if (e.timestamp) {
        const t = Date.parse(e.timestamp);
        if (Number.isFinite(t)) {
          first = Math.min(first, t);
          last = Math.max(last, t);
        }
      }
      const m = e.message;
      if (e.type !== "message" || !m) return;
      if (m.role === "assistant") {
        turns++;
        turn++;
        for (const name of toolCallsOf(m.content)) {
          if (WRITE_TOOLS.test(name)) lastWrite = i;
          if (name === "look") lastLook = i;
        }
      }
      if (m.role === "toolResult" && m.isError) {
        toolErrors++;
        const tool = String(m.toolName);
        if (GATE_TOOLS.test(tool)) gateRefusals++;
        refusals[classifyRefusal(textOf(m.content))]++;
        failures.push({
          owner,
          turn,
          tool,
          error: textOf(m.content).slice(0, 300),
        });
      }
    });
    if (owner === "skill-chart-beat" && lastWrite > lastLook)
      craftWithoutLook.push(path);
    const stamps = entries.map((e) => Date.parse(e.timestamp ?? "")).filter(Number.isFinite);
    if (stamps.length)
      phaseSeconds[owner] = (phaseSeconds[owner] ?? 0) + Math.round((Math.max(...stamps) - Math.min(...stamps)) / 1000);
  }

  return {
    story,
    phase: state.phase,
    completed: state.phase === "done" || (state.phase === "delivery" && (await deliveredAndClosed(storyDir))),
    gateRefusals,
    toolErrors,
    turns,
    seconds: Number.isFinite(first) ? Math.round((last - first) / 1000) : 0,
    craftWithoutLook,
    failures,
    phaseSeconds,
    refusals,
    capHits: reportCapHits(join(root, ".splash-harness", "report.json")),
    ...(await runFidelity(liveLayout(storyDir), sheetTakeaway(sheet))),
  };
}

/** R20: the tune ships only if it completes more runs, or as many with fewer gate refusals. */
export function releaseDecision(
  stock: RunScore[],
  tuned: RunScore[],
): "ship tuned" | "ship stock" {
  // A run that reached done unfaithful (R1: wrong headline, a false figure, a visual blocker) did not complete.
  const done = (rs: RunScore[]) => rs.filter((r) => r.completed && r.faithful).length;
  const refusals = (rs: RunScore[]) =>
    rs.reduce((n, r) => n + r.gateRefusals, 0);
  if (done(tuned) !== done(stock))
    return done(tuned) > done(stock) ? "ship tuned" : "ship stock";
  return refusals(tuned) < refusals(stock) ? "ship tuned" : "ship stock";
}

if (import.meta.main) {
  const [root, story] = process.argv.slice(2);
  if (!root || !story) {
    console.error("usage: bun harness-pi/eval/score.ts <run-root> <story>");
    process.exit(2);
  }
  const score = await scoreRun(root, story);
  console.log(
    JSON.stringify({ ...score, failures: score.failures.length }, null, 2),
  );
}
