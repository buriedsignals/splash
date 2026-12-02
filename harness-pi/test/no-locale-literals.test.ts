import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// U19 (R14): a kit or worked example that fixes the page's language ("fr-FR" in toLocaleString) prints a Polish
// story's numbers in French, and the student copies it. Every language comes from craft/_shared/locale.mjs.
const CRAFT = join(import.meta.dir, "..", "craft");
// A region-tagged language ("fr-FR", "en-GB"…) anywhere in code, or a bare one handed straight to a formatter.
const TAG = /(["'`])[a-z]{2}-[A-Z]{2}\1/;
const CALL = /(?:toLocale(?:String|DateString|TimeString|UpperCase|LowerCase)|Intl\.\w+)\(\s*["'`][a-z]{2}/;

// Comments may name a tag; they are blanked line for line so a site keeps its line number.
const code = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

export function localeLiterals(file: string, text: string) {
  return code(text)
    .split("\n")
    .flatMap((line, i) => (TAG.test(line) || CALL.test(line) ? [`${file}:${i + 1}`] : []));
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === "node_modules" || f === "research" ? [] : files(p);
    return /\.(mjs|ts|tsx)$/.test(f) && f !== "locale.mjs" ? [p] : [];
  });
}

describe("the language a kit prints in", () => {
  it("should name a kit that passes toLocaleString a fixed tag", () => {
    const fixture = join(import.meta.dir, "fixtures", "locale-lint", "kit.mjs");
    expect(localeLiterals("kit.mjs", readFileSync(fixture, "utf8"))).toEqual(["kit.mjs:2"]);
  });
  it("should come from the story under craft/, never a tag in the code", () => {
    const sites = files(CRAFT).flatMap((p) => localeLiterals(relative(CRAFT, p), readFileSync(p, "utf8")));
    expect(sites).toEqual([]);
  });
});
