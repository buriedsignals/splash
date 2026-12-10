// The analyst's data.json, its country names in the press form (named-rows.mjs pressNames), written back once before
// craft reads it. sealed6-syria-refugees-flow rerun (Qwen3.5-9B, 2026-12-10): « Netherlands (Kingdom of the) ».
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { pressNames } from "./named-rows.mjs";

/** Rewrites `file` when a name changes; returns the renamed pairs, each once. */
export function pressDataJson(file: string): [string, string][] {
  if (!existsSync(file)) return [];
  const table = JSON.parse(readFileSync(file, "utf8"));
  const { renamed } = pressNames(table, dirname(file)) as { renamed: [string, string][] };
  if (!renamed.length) return [];
  writeFileSync(file, `${JSON.stringify(table, null, 2)}\n`);
  return [...new Map(renamed.map(([a, b]) => [a, b])).entries()];
}
