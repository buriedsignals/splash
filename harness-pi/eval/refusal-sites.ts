// Every refusal site in the harness's own code (plan U10, KTD5): each `new GestureRefusal(` and each
// `throw new Error(` under craft/_shared/ and src/, with the text a student would read. A site passes when it carries
// a fix (a GestureRefusal's third argument) or when its literal text names a value that works or the next step, as
// U5's classifier reads it.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { classifyRefusal } from "./refusal-class.ts";

export type RefusalSite = { file: string; line: number; kind: "GestureRefusal" | "Error"; text: string; fixed: boolean };

/** The top-level arguments of the call whose "(" sits at `open`, as source text; strings and templates are skipped. */
export function callArgs(src: string, open: number): string[] {
  const args: string[] = [];
  let start = open + 1;
  // One stack for every opener: brackets, quotes, templates and a template's ${ … }.
  const stack: string[] = ["("];
  for (let i = open + 1; i < src.length; i++) {
    const c = src[i];
    const top = stack[stack.length - 1];
    if (top === "'" || top === '"' || top === "`") {
      if (c === "\\") i++;
      else if (c === top) stack.pop();
      else if (top === "`" && c === "$" && src[i + 1] === "{") {
        stack.push("${");
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      i = src.indexOf("\n", i);
      if (i < 0) break;
      continue;
    }
    if (c === "'" || c === '"' || c === "`" || c === "(" || c === "[" || c === "{") stack.push(c);
    else if (c === ")" || c === "]" || c === "}") {
      stack.pop();
      if (!stack.length) {
        args.push(src.slice(start, i).trim());
        return args.filter(Boolean);
      }
    } else if (c === "," && stack.length === 1) {
      args.push(src.slice(start, i).trim());
      start = i + 1;
    }
  }
  return args;
}

/** What a message's source reads as: literals kept, every interpolation and variable replaced by X. */
export function literalText(source: string): string {
  const parts: string[] = [];
  const re = /`((?:\\.|\$\{(?:[^{}]|\{[^{}]*\})*\}|[^`\\])*)`|"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g;
  for (const m of source.matchAll(re)) parts.push((m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, "X"));
  return parts.length ? parts.join("") : "X";
}

export function refusalSites(roots: string[], base: string): RefusalSite[] {
  const sites: RefusalSite[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== "node_modules") walk(path);
        continue;
      }
      if (!/\.(mjs|ts|tsx)$/.test(name) || name.endsWith(".d.ts")) continue;
      const src = readFileSync(path, "utf8");
      for (const m of src.matchAll(/new (GestureRefusal|Error)\(/g)) {
        const kind = m[1] === "GestureRefusal" ? "GestureRefusal" : "Error";
        if (kind === "Error" && !/throw\s+$/.test(src.slice(Math.max(0, m.index - 12), m.index))) continue;
        const args = callArgs(src, m.index + m[0].length - 1);
        const message = kind === "GestureRefusal" ? (args[1] ?? "") : (args[0] ?? "");
        const field = kind === "GestureRefusal" ? literalText(args[0] ?? "") : "";
        const text = `${field ? `${field}: ` : ""}${literalText(message)}`;
        const fixed = kind === "GestureRefusal" && args.length >= 3 && !/^(undefined|null)$/.test(args[2]);
        sites.push({ file: relative(base, path), line: src.slice(0, m.index).split("\n").length, kind, text, fixed });
      }
    }
  };
  for (const root of roots) walk(root);
  return sites;
}

/** A site the student cannot act on: no fix, and text naming neither a value that works nor a next step. */
export const offends = (s: RefusalSite) => !s.fixed && classifyRefusal(s.text) !== "a";
