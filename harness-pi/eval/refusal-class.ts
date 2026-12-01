// How useful each refusal a run met was to the model (plan U5, R3). A: it names the field and a value that works
// or the next step. B: it names the field only. C: a raw error, or nothing the model can act on. Tom's rule "every
// refusal names the field and a value that works" (realignment plan 1.3) is measured here, not assumed.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export type RefusalClass = "a" | "b" | "c";
export type RefusalMix = Record<RefusalClass, number>;
export type CapHits = { storyboard: number; craft: number; other: number };
type Step = { owner: string; stop: string; seconds?: number };

// A runtime or file-system error as the engine raised it: the model is told what broke, never what to do.
const RAW =
  /^(E[A-Z]{2,}\b|[A-Z][A-Za-z]*Error\b|Maximum call stack|Cannot (read|set) propert|undefined is not|\S+ is not (a function|defined|iterable))/;
// A next step or a value that works: an imperative the model can carry out, or a list of what does exist.
const STEP =
  /(a value that works|\b(ask|record|give|use|call|drop|draw|fix|correct|keep|edit|change|check|add|remove|set|write|replace|rename|move|pass|return|filter|name|end your turn)\b|\blook (the row )?up\b|\bNext:|\bthe closest\b|\bclosest passage\b|\bholds: |\bYour tools are\b|\binstead\b)/i;

/** The decisive part of a refusal: a render's last REFUSED line, past the notes it printed first. */
function decisive(text: string): string {
  const at = text.lastIndexOf("REFUSED");
  const tail = at >= 0 ? text.slice(at) : text;
  return tail.replace(/^REFUSED\s*[—:-]?\s*/, "").trim();
}

export function classifyRefusal(text: string): RefusalClass {
  const said = decisive(text);
  if (!said || RAW.test(said)) return "c";
  return STEP.test(said) ? "a" : "b";
}

/** Every errored tool result in a story's session logs (`<sessions>/<story>/<owner>/<slot>/*.jsonl`), classified. */
export function refusalsIn(sessionsDir: string): RefusalMix {
  const mix: RefusalMix = { a: 0, b: 0, c: 0 };
  if (!existsSync(sessionsDir)) return mix;
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith(".jsonl"))
        for (const line of readFileSync(path, "utf8").split("\n")) {
          if (!line.trim()) continue;
          let entry: {
            type?: string;
            message?: { role?: string; isError?: boolean; content?: unknown };
          };
          try {
            entry = JSON.parse(line);
          } catch {
            continue;
          }
          const m = entry.message;
          if (
            entry.type !== "message" ||
            m?.role !== "toolResult" ||
            !m.isError
          )
            continue;
          const text = Array.isArray(m.content)
            ? m.content.map((c: { text?: string }) => c?.text ?? "").join(" ")
            : String(m.content ?? "");
          mix[classifyRefusal(text)]++;
        }
    }
  };
  walk(sessionsDir);
  return mix;
}

const STORYBOARD_OWNERS = /^(skill:storyboard|persona:editor|skill:intake)$/;
const CRAFT_OWNERS =
  /^(skill:(chart|map|image|dw)-|skill:scrolly$|persona:designer$)/;
const CAP = /min cap$|^round cap$|^tool-call cap$|^step cap$/;

/** Sessions that stopped on a time, round or tool-call cap, by phase. A craft session's stop reaches only the
 * transcript ("CRAFT stop: 15 min cap"): its step records the harness that drove the render, not the session. */
export function capHits(steps: Step[], transcript: string[] = []): CapHits {
  const hits: CapHits = { storyboard: 0, craft: 0, other: 0 };
  for (const s of steps) {
    if (!CAP.test(s.stop)) continue;
    if (STORYBOARD_OWNERS.test(s.owner)) hits.storyboard++;
    else if (CRAFT_OWNERS.test(s.owner)) hits.craft++;
    else hits.other++;
  }
  for (const line of transcript) {
    const stop = /^CRAFT stop: (.*)$/.exec(line)?.[1]?.trim();
    if (stop && CAP.test(stop)) hits.craft++;
  }
  return hits;
}

type Report = { steps: Step[]; transcript: string[] };

/** The steps and transcript a run report records (`report.json`), or none when the run left no report. */
export function readReport(report: string): Report {
  if (!existsSync(report)) return { steps: [], transcript: [] };
  const r = JSON.parse(readFileSync(report, "utf8"));
  return {
    steps: Array.isArray(r.steps) ? r.steps : [],
    transcript: Array.isArray(r.transcript) ? r.transcript.map(String) : [],
  };
}

/** Cap hits of the run a report records. */
export function reportCapHits(report: string): CapHits {
  const r = readReport(report);
  return capHits(r.steps, r.transcript);
}
