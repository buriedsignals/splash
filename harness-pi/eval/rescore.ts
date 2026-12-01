// Re-scores kept runs under R1 without rerunning a model (plan U4): each run's kept directory is read through the
// kept layout, its completion and old headline reading come from the results line run-eval wrote for its tag.
//   bun harness-pi/eval/rescore.ts <tag-prefix>...   e.g. sealed4- sealed5-
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ARMS } from "../src/pi.ts";
import { keptLayout, runFidelity, sheetTakeaway } from "./score.ts";
import { type CapHits, type RefusalMix, refusalsIn, reportCapHits } from "./refusal-class.ts";

const KEPT = join(homedir(), ".splash-harness", "kept-runs");
const RESULTS = join(import.meta.dirname, "results");
const SHEETS = join(import.meta.dirname, "sheets");

export type Rescored = {
  tag: string;
  story: string;
  arm: string;
  completed: boolean | null;
  oldHeadline: boolean | null;
  faithfulHeadline: { headline: boolean; credit: boolean };
  faithful: boolean;
  blockers: string[];
  advisory: string[];
  notRescorable: string[];
  refusals: RefusalMix;
  capHits: CapHits;
};

/** The story and arm a run-eval tag names, `<story>-<arm>-<epoch ms>`; the longest arm wins (osaurus-qwen, not qwen). */
export function parseTag(tag: string): { story: string; arm: string } | null {
  const m = /^(.*)-(\d{10,})$/.exec(tag);
  if (!m) return null;
  const arm = Object.keys(ARMS)
    .filter((a) => m[1].endsWith(`-${a}`))
    .sort((a, b) => b.length - a.length)[0];
  return arm ? { story: m[1].slice(0, -arm.length - 1), arm } : null;
}

/** Each run's results line by tag, so the kept directory's score can stand beside what was published. */
export function resultLines(dir = RESULTS): Map<string, Record<string, unknown>> {
  const out = new Map<string, Record<string, unknown>>();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort())
    for (const line of readFileSync(join(dir, f), "utf8").split("\n").filter(Boolean)) {
      try {
        const r = JSON.parse(line);
        if (typeof r.tag === "string") out.set(r.tag, r);
      } catch {}
    }
  return out;
}

export async function rescore(keepDir: string, tag: string, line?: Record<string, unknown>, sheets = SHEETS): Promise<Rescored> {
  const parsed = parseTag(tag) ?? { story: tag, arm: "?" };
  const r = await runFidelity(keptLayout(keepDir), sheetTakeaway(join(sheets, `${parsed.story}.json`)));
  const old = line?.faithful as { headline?: boolean } | undefined;
  return {
    tag,
    ...parsed,
    completed: typeof line?.completed === "boolean" ? line.completed : null,
    oldHeadline: typeof old?.headline === "boolean" ? old.headline : null,
    faithfulHeadline: r.faithfulHeadline,
    faithful: r.faithful,
    blockers: r.defects.filter((d) => d.blocking).map((d) => `b${d.beat} ${d.kind}: ${d.detail}`),
    advisory: r.defects.filter((d) => !d.blocking).map((d) => `b${d.beat} ${d.kind}: ${d.detail}`),
    notRescorable: r.notRescorable,
    refusals: refusalsIn(join(keepDir, "sessions", parsed.story)),
    capHits: reportCapHits(join(keepDir, "report.json")),
  };
}

if (import.meta.main) {
  const prefixes = process.argv.slice(2);
  if (!prefixes.length) {
    console.error("usage: bun harness-pi/eval/rescore.ts <tag-prefix>...");
    process.exit(2);
  }
  const lines = resultLines();
  for (const tag of readdirSync(KEPT).filter((t) => prefixes.some((p) => t.startsWith(p))).sort()) {
    const r = await rescore(join(KEPT, tag), tag, lines.get(tag));
    console.log(JSON.stringify(r));
  }
}
