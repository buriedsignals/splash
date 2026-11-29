// The craft step's staging as a typed record, not free code (Spotlight's report-draft pattern: the model sends a
// bounded JSON plan, code writes the file). The 12B declares its gestures through record_gestures; the schema's `do`
// is a closed enum of the gestures the kit draws. Names are a closed set held by code, not by the schema: llama-server
// did not constrain Gemma 4's tool arguments to an enum (measured: "Polska" against ["Poland", …], 3 of 3), and Pi
// copies and compiles a tool's schema once per session, so the names the beat draws — which change with beat.mjs —
// are listed in every beat.mjs write's result and checked here. An unknown name is refused with the closest drawn
// ones; a gesture refused twice for one is dropped and the rest recorded (Spotlight: back once, then marked). The
// list goes to beats/<id>/gestures.json, which the kit's importBeat merges into the beat.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { Bases } from "./fs.ts";

const SEP = " · ";
/** How many names a write's result lists (the rest are counted); code checks against all of them. */
export const MAX_LISTED = 80;

const fold = (v: string) => v.normalize("NFKC").trim().toLowerCase();

/** The names data.json can give a drawn row: its text values, its times, and time · entity pairs. */
export function dataNames(table: {
  columns: { name: string; type: string }[];
  rows: unknown[][];
}): string[] {
  const out = new Set<string>();
  const distinct = (i: number) => [
    ...new Set(
      table.rows
        .map((r) => r[i])
        .filter((v) => v !== null && v !== "")
        .map(String),
    ),
  ];
  const time = table.columns.findIndex((c) =>
    /^(year|ann[ée]e|jahr|rok|ano|año|anno|date|t|time|period|month)$/i.test(
      c.name,
    ),
  );
  const texts = table.columns
    .map((c, i) => ({ c, i }))
    .filter(({ c, i }) => i !== time && c.type !== "number");
  for (const { i } of texts)
    for (const v of distinct(i).slice(0, 300)) out.add(v);
  if (time >= 0) {
    for (const v of distinct(time)) out.add(v);
    const entity = texts.find(({ i }) => distinct(i).length > 1) ?? texts[0];
    if (entity)
      for (const r of table.rows)
        if (r[time] != null && r[entity.i] != null)
          out.add(`${r[time]}${SEP}${r[entity.i]}`);
  }
  return [...out];
}

/**
 * The names the beat as written draws, read from beat.mjs in a child process (the model's code never runs in the
 * harness): every name, series, key, label, entity or group its arrays hold, and key · series pairs.
 */
// The beat's own sentences, never names it draws: listed as names, a title became the "closest name" to the row a beat
// whose rows came out empty meant (sealed2-wp-rwanda-top, Qwen3.5-9B, 2026-11-26).
const PROSE_KEYS = ["title", "eyebrow", "standfirst", "subtitle", "source", "limits", "alt", "scope", "caption", "credit", "note", "notes"];

/** The beat's top-level lists that came out empty ("rows"), or null if beat.mjs does not run. */
export function emptyLists(beatDir: string): string[] | null {
  const script = `const { default: b } = await import(${JSON.stringify(join(beatDir, "beat.mjs"))} + "?t=" + Date.now());
console.log(JSON.stringify(Object.entries(b ?? {}).filter(([k, v]) => Array.isArray(v) && !v.length && !${JSON.stringify(["gestures", ...PROSE_KEYS])}.includes(k)).map(([k]) => k)));`;
  const res = Bun.spawnSync(["bun", "-e", script], { cwd: beatDir, timeout: 20_000 });
  if (res.exitCode !== 0) return null;
  try {
    return JSON.parse(res.stdout.toString().trim().split("\n").at(-1) ?? "[]");
  } catch {
    return null;
  }
}

/** What a write is told when the beat's lists came out empty. */
export function emptyNote(keys: string[]): string {
  return keys.length
    ? `beat.mjs's ${keys.join(" and ")} is an empty list: the beat draws no row. The code that builds it kept none — print what it filters on (a column, a year) against data.json's rows, and fix it in beat.mjs before naming marks.`
    : "";
}

export function beatNames(beatDir: string): string[] | null {
  const script = `const { default: b } = await import(${JSON.stringify(join(beatDir, "beat.mjs"))} + "?t=" + Date.now());
const prose = new Set(${JSON.stringify(PROSE_KEYS)});
const out = new Set();
const visit = (v, d) => {
  if (d > 4 || !v || typeof v !== "object") return;
  if (Array.isArray(v)) { for (const x of v.slice(0, 100000)) { if (typeof x === "string" || typeof x === "number") out.add(String(x)); else visit(x, d + 1); } return; }
  for (const k of ["name", "series", "key", "label", "entity", "group"]) if (typeof v[k] === "string" || typeof v[k] === "number") out.add(String(v[k]));
  if (v.series != null && (v.key ?? v.t) != null) out.add(String(v.key ?? v.t) + ${JSON.stringify(SEP)} + String(v.series));
  for (const [k, x] of Object.entries(v)) if (k !== "gestures" && !prose.has(k) && typeof x === "object") visit(x, d + 1);
};
for (const [k, v] of Object.entries(b ?? {})) if (k !== "gestures" && !prose.has(k) && typeof v === "object") visit(v, 0);
const fs = await import("node:fs");
if (fs.existsSync("names.mjs") && fs.existsSync("data.json")) {
  const { drawnNames } = await import(process.cwd() + "/names.mjs");
  const kit = drawnNames(b ?? {}, JSON.parse(fs.readFileSync("data.json", "utf8")));
  const own = [...out]; out.clear();
  for (const n of [...kit.slice(0, 40), ...own, ...kit.slice(40)]) out.add(String(n));
}
console.log(JSON.stringify([...out]));`;
  const res = Bun.spawnSync(["bun", "-e", script], {
    cwd: beatDir,
    timeout: 20_000,
  });
  if (res.exitCode !== 0) return null;
  try {
    const names = JSON.parse(
      res.stdout.toString().trim().split("\n").at(-1) ?? "[]",
    );
    return Array.isArray(names) && names.length ? names : null;
  } catch {
    return null;
  }
}

/** 0 when one name holds the other, else the edit distance over the longer length (folded). */
function nameDistance(name: string, b: string): number {
  const a = fold(name);
  {
    const f = fold(b);
    if (f.includes(a) || a.includes(f)) return 0;
    const m: number[] = Array.from({ length: f.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = m[0];
      m[0] = i;
      for (let j = 1; j <= f.length; j++) {
        const t = m[j];
        m[j] = Math.min(
          m[j] + 1,
          m[j - 1] + 1,
          prev + (a[i - 1] === f[j - 1] ? 0 : 1),
        );
        prev = t;
      }
    }
    return m[f.length] / Math.max(a.length, f.length, 1);
  }
}

function closest(name: string, names: string[], n = 3): string[] {
  return [...names].sort((x, y) => nameDistance(name, x) - nameDistance(name, y)).slice(0, n);
}

/** The names as a write's result lists them. */
export function listNames(names: string[]): string {
  const shown = names
    .slice(0, MAX_LISTED)
    .map((n) => JSON.stringify(n))
    .join(", ");
  return names.length > MAX_LISTED
    ? `${shown} … and ${names.length - MAX_LISTED} more`
    : shown;
}

export interface GestureToolOptions {
  beat: string;
  /** The gestures this kit draws in this format. */
  gestures: string[];
  /** Renders the beat once the list is recorded (code renders, as Spotlight's finalize does); its text is returned. */
  render?: () => Promise<string>;
  /** The beat's format: a video's list is checked for its three gestures before anything renders. */
  format?: string;
}

// A mark the model gives as the row it meant ({ name: "Brunei" }, { series, t, value }) is that row's name:
// read back before Pi validates the arguments, which would otherwise refuse the whole list.
function markName(m: unknown): unknown {
  // A set written as one string ('{"KHM","TLS"}', '["KHM"]'): its quoted names (sealed5-cc-asia-map, 12B, 2026-11-29).
  if (typeof m === "string" && /^\s*[[{]\s*"[^"]*"(\s*,\s*"[^"]*")*\s*[\]}]\s*$/.test(m)) {
    const parts = [...m.matchAll(/"([^"]*)"/g)].map((x) => x[1]);
    return parts.length === 1 ? parts[0] : parts;
  }
  if (m === null || typeof m !== "object" || Array.isArray(m)) return m;
  const r = m as Record<string, unknown>;
  for (const k of ["name", "mark", "key", "label", "id", "entity", "category"])
    if (typeof r[k] === "string" || typeof r[k] === "number") return String(r[k]);
  if (r.series != null && (r.t ?? r.x ?? r.year) != null) return `${r.t ?? r.x ?? r.year}${SEP}${r.series}`;
  const first = Object.values(r).find((v) => typeof v === "string");
  return first ?? m;
}

export function prepareGestureArguments(args: unknown): unknown {
  const list = (args as { gestures?: unknown })?.gestures;
  if (!Array.isArray(list)) return args;
  let changed = false;
  const names = (v: unknown) => {
    const out = Array.isArray(v) ? v.flatMap((x) => markName(x)) : markName(v);
    if (Array.isArray(v) ? (out as unknown[]).length !== v.length || (out as unknown[]).some((x, i) => x !== v[i]) : out !== v) changed = true;
    return out;
  };
  const gestures = list.map((g) => {
    if (g === null || typeof g !== "object") return g;
    const out = { ...(g as Record<string, unknown>) };
    for (const k of ["mark", "marks", "of"]) if (out[k] !== undefined) out[k] = names(out[k]);
    /** A LIST AS A GESTURE'S VALUE: only a reference draws a value, so elsewhere the list is dropped, and on a
     *  reference a one-figure list is that figure, a longer one left to the note's figure (record()). Refused by the
     *  schema, a compare's [0.98, 1.1] made Qwen give up the tool (sealed2-fr-europe-lowest, 2026-11-25). */
    if (Array.isArray(out.value)) {
      changed = true;
      if (out.do === "reference" && out.value.length === 1 && Number.isFinite(Number(out.value[0]))) out.value = Number(out.value[0]);
      else delete out.value;
    }
    return out;
  });
  return changed ? { ...(args as object), gestures } : args;
}

/** record_gestures, and refresh(): re-reads the names the beat draws (call it after beat.mjs changes). */
export function gestureTools(
  bases: Bases,
  { beat, gestures, render, format }: GestureToolOptions,
) {
  const beatDir = join(bases.storyDir, "beats", beat);
  const dataFile = join(beatDir, "data.json");
  const names: string[] = existsSync(dataFile)
    ? dataNames(JSON.parse(readFileSync(dataFile, "utf8")))
    : [];
  // Names the render itself offered (a kit's rank names, "site 1", are in neither data.json nor beat.mjs): the
  // render is the authority, so a name it offers is never refused here (gx-proportional-symbol static, 12B, 2026-11-13).
  const learned = new Set<string>();
  const learn = (text: string) => {
    for (const m of text.matchAll(/gestures\[\d+\]\.(?:mark|marks|of)\b[^\n]*?(?:a value that works|the closest is): "([^"]+)"/g))
      if (m[1] !== "whole" && !names.includes(m[1])) (learned.add(m[1]), names.push(m[1]));
  };
  let empty: string[] = [];
  const refresh = (): string[] | null => {
    const drawn = beatNames(beatDir);
    empty = emptyLists(beatDir) ?? [];
    // beat.mjs changed: the same list may now render differently.
    last = "";
    if (drawn) names.splice(0, names.length, ...new Set([...drawn, ...learned]));
    return drawn;
  };
  // Refusals per gesture (by its position and do): the second for an unknown name drops it.
  const refusedOnce = new Set<string>();
  let last = "";
  let lastRendered = "";
  // The last record_gestures refusal, until a list is recorded: a reread in between is sent back to it.
  let refused: string | undefined;

  const tool = defineTool({
    name: "record_gestures",
    label: "Record gestures",
    description:
      "Record the beat's staging: the ordered gestures list (CONTRACT.md's gestures table). Marks are named only from the names the beat draws — every beat.mjs write lists them. This replaces any gestures in beat.mjs; render with render_beat after.",
    parameters: Type.Object({
      gestures: Type.Array(
        Type.Object({
          do: Type.String({ enum: gestures }),
          mark: Type.Optional(Type.Union([Type.String(), Type.Array(Type.String())])),
          marks: Type.Optional(Type.Array(Type.String())),
          of: Type.Optional(
            Type.Union([Type.String(), Type.Array(Type.String())]),
          ),
          value: Type.Optional(Type.Union([Type.Number(), Type.String()])),
          note: Type.Optional(Type.String()),
          label: Type.Optional(Type.String()),
          card: Type.Optional(
            Type.Union([Type.String(), Type.Array(Type.String())]),
          ),
        }),
      ),
    }),
    prepareArguments: prepareGestureArguments as (args: unknown) => never,
    async execute(_id, args) {
      try {
        const out = await record(args);
        refused = undefined;
        return out;
      } catch (e) {
        refused = (e as Error).message;
        throw e;
      }
    },
  });
  async function record({ gestures: list }: { gestures: any[] }) {
      if (!Array.isArray(list) || !list.length)
        throw new Error(
          'gestures: give at least one gesture, e.g. [{ do: "highlight", mark: "<a drawn name>" }]',
        );
      const known = new Set(names.map(fold));
      const dropped: string[] = [];
      const filled: string[] = [];
      const kept = list.filter((g, i) => {
        if (!gestures.includes(g.do))
          throw new Error(
            `gestures[${i}].do: "${g.do}" is not a gesture this kit draws — one of ${gestures.join(", ")}`,
          );
        // A rule with no value is drawn at NaN, and the render still exits 0 (G1a, 2026-11-07). Its value is
        // paperwork: read from the figure its note states; with none, the gesture is dropped, never refused —
        // refused, a 12B sent the same list nine times and never rendered.
        if (g.do === "reference" && !Number.isFinite(Number(g.value ?? NaN))) {
          const stated = String(g.note ?? "").match(/-?\d+(?:[.,]\d+)?/)?.[0]?.replace(",", ".");
          if (stated === undefined) {
            dropped.push(`gestures[${i}] (reference with no value and no figure in its note)`);
            return false;
          }
          g.value = Number(stated);
          filled.push(`gestures[${i}].value ${stated}, read from its note`);
        }
        const named = [
          ...(Array.isArray(g.mark) ? g.mark.map((m: string, k: number) => [`mark[${k}]`, m]) : g.mark !== undefined ? [["mark", g.mark]] : []),
          ...(g.marks ?? []).map((m: string, k: number) => [`marks[${k}]`, m]),
          ...(Array.isArray(g.of)
            ? g.of.filter((m: string) => fold(String(m)) !== "whole").map((m: string, k: number) => [`of[${k}]`, m])
            : []),
        ] as [string, string][];
        // A composed name ("Pologne · 2024": a row at one of its series) is known when each of its parts is.
        const knownName = (m: string) => known.has(fold(m)) || (m.includes(SEP.trim()) && m.split(SEP.trim()).every((p) => known.has(fold(p))));
        const unknown = named.find(([, m]) => known.size > 0 && !knownName(String(m)));
        if (!unknown) return true;
        // No drawn name is near it (a code the data has no row for: "PRK" offered "ARG", "ARM", "BRB"): a refusal has
        // no value that works to offer, and a 12B re-read data.json until the craft stopped (sealed5-cc-asia-map,
        // 2026-11-29). It is dropped at once; a near miss ("Polska") is still refused with the drawn name.
        const near = closest(String(unknown[1]), names, 1)[0];
        if (near === undefined || nameDistance(String(unknown[1]), near) > 0.5) {
          dropped.push(`gestures[${i}] (${g.do} on "${unknown[1]}": "${unknown[1]}" is not a name the beat draws, nor close to one)`);
          return false;
        }
        const key = `${i}:${g.do}`;
        if (refusedOnce.has(key)) {
          dropped.push(`gestures[${i}] (${g.do} on "${unknown[1]}", refused twice for a name the beat does not draw)`);
          return false;
        }
        refusedOnce.add(key);
        throw new Error(
          `gestures[${i}].${unknown[0]}: "${unknown[1]}" is not a name the beat draws — the closest are ${closest(
            String(unknown[1]),
            names,
          )
            .map((c) => JSON.stringify(c))
            .join(", ")}. ${empty.length ? `${emptyNote(empty)} ` : ""}A second unknown name drops this gesture.`,
        );
      });
      if (format === "video" && kept.length !== 3)
        throw new Error(`a video takes exactly three gestures — reveal, the subject, a conclusion — and this list has ${kept.length}`);
      if (!kept.length)
        throw new Error(
          `every gesture named marks the beat does not draw${dropped.length ? ` (${dropped.join(", ")})` : ""}; ${empty.length ? `${emptyNote(empty)} ` : ""}the names it draws: ${listNames(names)}`,
        );
      // The same list again changes nothing: a 12B recorded one list twenty times and never rendered.
      const signature = JSON.stringify(kept);
      if (signature === last && !render) throw new Error("this is the list already recorded: render it with render_beat, or change it");
      // T1: the same list with nothing written since re-rendered the same still; answer it from that render.
      if (signature === last)
        return {
          content: [{ type: "text" as const, text: `identical to your previous call, and neither the list nor beat.mjs changed since — not rendered again. That call rendered:\n${lastRendered}\nChange the list or the beat, or reply DONE if that render is right.` }],
          details: {},
        };
      last = signature;
      writeFileSync(join(beatDir, "gestures.json"), `${JSON.stringify({ gestures: kept }, null, 2)}\n`);
      const rendered = render ? `\n${await render()}` : "";
      learn(rendered);
      lastRendered = rendered.trimStart();
      return {
        content: [
          {
            type: "text" as const,
            text: `recorded ${kept.length} gestures in beats/${beat}/gestures.json${filled.length ? `; filled ${filled.join(", ")}` : ""}${dropped.length ? `; dropped ${dropped.join(", ")}` : ""}${render ? "; rendered:" : "; render with render_beat"}${rendered}`,
          },
        ],
        details: {},
      };
  }
  return { recordGestures: tool, refresh, learn, pending: () => refused, emptied: () => emptyNote(empty) };
}
