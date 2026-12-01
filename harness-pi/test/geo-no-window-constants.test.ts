// No kit carries its own lat/lon window (plan U14): ~40 per-kit Europe windows framed a Brazil or Oceania study on
// Europe. The one camera decision and the Europe window live in craft/_shared/geo-frame.mjs; this scans craft/ for a
// window literal anywhere else.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const ALLOWED = new Set(["_shared/geo-frame.mjs"]);
const NUM = String.raw`-?\d+(?:\.\d+)?`;
const BOX = new RegExp(String.raw`\[\s*\[\s*(${NUM})\s*,\s*(${NUM})\s*\]\s*,\s*\[\s*(${NUM})\s*,\s*(${NUM})\s*\]\s*\]`, "g");
const FLAT = new RegExp(String.raw`(?:WINDOW|BOUNDS|BBOX|EXTENT)\w*\s*=\s*(?:Object\.freeze\()?\[\s*(${NUM})\s*,\s*(${NUM})\s*,\s*(${NUM})\s*,\s*(${NUM})\s*\]`, "gi");
const BOUNDS_DEFAULT = new RegExp(String.raw`["']--bounds["']\s*,\s*["']${NUM},${NUM},${NUM},${NUM}["']`, "g");

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
const geographic = (w: number, s: number, e: number, n: number) =>
  w < e && s < n && Math.abs(w) <= 180 && Math.abs(e) <= 180 && Math.abs(s) <= 90 && Math.abs(n) <= 90 && e - w >= 5 && n - s >= 5 && (w !== 0 || s !== 0);

/** The window literals in one source text, as `w,s,e,n` strings. */
export function windowLiterals(src: string): string[] {
  const code = stripComments(src);
  const out: string[] = [];
  for (const re of [BOX, FLAT]) for (const m of code.matchAll(re)) if (geographic(+m[1], +m[2], +m[3], +m[4])) out.push(m.slice(1, 5).join(","));
  for (const m of code.matchAll(BOUNDS_DEFAULT)) out.push(m[0]);
  return out;
}

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === "research" || f === "node_modules" || f === "plate" ? [] : sources(p);
    return /\.(mjs|ts|tsx)$/.test(f) ? [p] : [];
  });
}

describe("the window literal scan", () => {
  it("should find a Europe window written as a box", () => {
    expect(windowLiterals("const B = [[-25,34],[42,68]];")).toEqual(["-25,34,42,68"]);
  });
  it("should find a flat window named as one", () => {
    expect(windowLiterals("export const WINDOW = Object.freeze([-25, 34, 41, 71.5]);")).toEqual(["-25,34,41,71.5"]);
  });
  it("should find a numeric --bounds default", () => {
    expect(windowLiterals('flag("--bounds", "-25,34,42,68")').length).toBe(1);
  });
  it("should ignore a window quoted in a comment", () => {
    expect(windowLiterals("// was [[-25, 34], [42, 68]]\nconst x = 1;")).toEqual([]);
  });
});

describe("the craft tree", () => {
  it("should carry no lat/lon window outside geo-frame.mjs", () => {
    const hits = sources(CRAFT)
      .map((p) => [relative(CRAFT, p), windowLiterals(readFileSync(p, "utf8"))] as const)
      .filter(([rel, found]) => found.length && !ALLOWED.has(rel))
      .map(([rel, found]) => `${rel}: ${found.join(" | ")}`);
    expect(hits).toEqual([]);
  });
});
