// How often each harness refusal fired, over every kept session log (realignment plan 1.4, Tom REMI §4 "prefer
// removal"). A refusal is a `throw new Error(<template>)` in src/tools; its template becomes a pattern, and every
// refused tool result in ~/.splash-harness/kept-runs is matched to the first refusal whose pattern it fits. A refusal
// that never fired is a removal candidate; one that fires inside gold sessions is checked against the control set.
//
//   bun harness-pi/eval/guard-census.ts [--runs DIR] [--gold MANIFEST] [--json OUT]

import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

export interface Guard {
  id: string;
  pattern: RegExp;
  head: string;
}

/** The template or string literal starting at `at` (its opening quote), without the quotes. */
function literalAt(src: string, at: number): string | undefined {
  const q = src[at];
  if (q !== "`" && q !== '"' && q !== "'") return undefined;
  let i = at + 1;
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (q === "`" && c === "$" && src[i + 1] === "{") {
      depth++;
      i++;
      continue;
    }
    if (depth && c === "}") {
      depth--;
      continue;
    }
    if (!depth && c === q) return src.slice(at + 1, i);
  }
  return undefined;
}

/** A literal's text as a pattern: interpolations match anything, everything else matches itself. */
export function templatePattern(literal: string): RegExp {
  const parts: string[] = [];
  let i = 0;
  let text = "";
  while (i < literal.length) {
    if (literal[i] === "$" && literal[i + 1] === "{") {
      let depth = 1;
      let j = i + 2;
      for (; j < literal.length && depth; j++) {
        if (literal[j] === "{") depth++;
        else if (literal[j] === "}") depth--;
      }
      parts.push(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "[\\s\\S]*?");
      text = "";
      i = j;
      continue;
    }
    if (literal[i] === "\\" && literal[i + 1]) {
      text += literal[i + 1] === "n" ? "\n" : literal[i + 1];
      i += 2;
      continue;
    }
    text += literal[i++];
  }
  parts.push(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${parts.join("")}`);
}

/** Every refusal in the tool sources whose message is a literal, in file order; the others are listed apart. */
export function guardsIn(files: { path: string; src: string }[]): {
  guards: Guard[];
  unparsed: string[];
} {
  const guards: Guard[] = [];
  const unparsed: string[] = [];
  for (const { path, src } of files) {
    for (const m of src.matchAll(/throw new Error\(\s*/g)) {
      const at = m.index + m[0].length;
      const line = src.slice(0, m.index).split("\n").length;
      const id = `${basename(path)}:${line}`;
      // A ternary message (`cond ? \`a\` : \`b\``) yields one guard per branch.
      const end = src.indexOf(");\n", at);
      const body = src.slice(at, end < 0 ? at + 600 : end);
      const literals: string[] = [];
      for (let k = 0; k < body.length; k++) {
        if ("`\"'".includes(body[k])) {
          const lit = literalAt(body, k);
          if (lit === undefined) break;
          literals.push(lit);
          k += lit.length + 1;
        }
      }
      const usable = literals.filter(
        (l) => l.replace(/\$\{[^}]*\}/g, "").trim().length >= 8,
      );
      if (!usable.length) unparsed.push(id);
      usable.forEach((l, n) =>
        guards.push({
          id: usable.length > 1 ? `${id}${"abcdef"[n]}` : id,
          pattern: templatePattern(l),
          head: l.slice(0, 90),
        }),
      );
    }
  }
  // Two tools that refuse with the same text (the story's and the beat's edit_file) are one refusal to the model.
  const same = new Map<string, Guard>();
  for (const g of guards) {
    const seen = same.get(g.pattern.source);
    if (seen) seen.id += `+${g.id}`;
    else same.set(g.pattern.source, g);
  }
  guards.splice(0, guards.length, ...same.values());
  // Most specific first: a pattern that begins with a wildcard would swallow every message.
  guards.sort(
    (a, b) =>
      b.pattern.source.replace(/\[\\s\\S\]\*\?/g, "").length -
      a.pattern.source.replace(/\[\\s\\S\]\*\?/g, "").length,
  );
  return { guards, unparsed };
}

function* sessionFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) yield* sessionFiles(p);
    else if (name.endsWith(".jsonl")) yield p;
  }
}

export interface Refusal {
  session: string;
  tool: string;
  text: string;
}

export function refusalsIn(path: string): Refusal[] {
  const out: Refusal[] = [];
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line.includes('"isError":true')) continue;
    try {
      const m = JSON.parse(line).message;
      if (m?.role !== "toolResult" || !m.isError) continue;
      out.push({
        session: path,
        tool: m.toolName,
        text: (m.content ?? [])
          .map((c: { text?: string }) => c.text ?? "")
          .join(""),
      });
    } catch {}
  }
  return out;
}

if (import.meta.main) {
  const arg = (k: string, d: string) => {
    const i = process.argv.indexOf(k);
    return i > 0 ? process.argv[i + 1] : d;
  };
  const runs = arg("--runs", join(homedir(), ".splash-harness/kept-runs"));
  const goldManifest = arg(
    "--gold",
    join(homedir(), ".splash-harness/gold/2026-11-20/gold-manifest.jsonl"),
  );
  const toolsDir = join(import.meta.dir, "../src/tools");
  const files = readdirSync(toolsDir)
    .filter((f) => f.endsWith(".ts"))
    .map((f) => ({
      path: join(toolsDir, f),
      src: readFileSync(join(toolsDir, f), "utf8"),
    }));
  const { guards, unparsed } = guardsIn(files);
  const gold = new Set(
    readFileSync(goldManifest, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l).session as string),
  );
  const fired = new Map<
    string,
    { all: number; gold: number; sessions: Set<string>; sample: string }
  >();
  let unmatched = 0;
  const unmatchedSamples = new Map<string, number>();
  let sessions = 0;
  for (const f of sessionFiles(runs)) {
    sessions++;
    for (const r of refusalsIn(f)) {
      const g = guards.find((x) => x.pattern.test(r.text));
      if (!g) {
        unmatched++;
        const k = `${r.tool}: ${r.text.slice(0, 70)}`;
        unmatchedSamples.set(k, (unmatchedSamples.get(k) ?? 0) + 1);
        continue;
      }
      const e = fired.get(g.id) ?? {
        all: 0,
        gold: 0,
        sessions: new Set(),
        sample: r.text.slice(0, 160),
      };
      e.all++;
      if (gold.has(f)) e.gold++;
      e.sessions.add(f);
      fired.set(g.id, e);
    }
  }
  const rows = guards
    .map((g) => ({
      id: g.id,
      head: g.head,
      all: fired.get(g.id)?.all ?? 0,
      gold: fired.get(g.id)?.gold ?? 0,
      sessions: fired.get(g.id)?.sessions.size ?? 0,
      sample: fired.get(g.id)?.sample ?? "",
    }))
    .sort((a, b) => a.all - b.all || a.id.localeCompare(b.id));
  console.log(
    `${sessions} sessions, ${guards.length} refusals parsed (${unparsed.length} unparsed: ${unparsed.join(", ")}), ${unmatched} refused results unmatched`,
  );
  for (const r of rows)
    console.log(
      `${String(r.all).padStart(5)} ${String(r.gold).padStart(4)} ${String(r.sessions).padStart(4)}  ${r.id.padEnd(18)} ${r.head.replace(/\n/g, " ")}`,
    );
  console.log("\nunmatched (top 25):");
  for (const [k, n] of [...unmatchedSamples]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25))
    console.log(`${String(n).padStart(5)}  ${k.replace(/\n/g, " ")}`);
  const out = arg("--json", "");
  if (out)
    writeFileSync(
      out,
      JSON.stringify({ sessions, unparsed, unmatched, rows }, null, 2),
    );
}
