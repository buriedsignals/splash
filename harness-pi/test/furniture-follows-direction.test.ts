import { describe, expect, it } from "bun:test";
import { Glob } from "bun";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deriveFurniture } from "../../shared/chart-beat/render-still.mjs";

// U24 (R18): a kit's furniture (eyebrow, footer, legend, rules) takes its colours and faces from the
// composed direction, so no kit file may carry a colour or font-family literal of its own.
const CRAFT = join(import.meta.dirname, "..", "craft");

// Literals that are not furniture, each with why.
const NOT_FURNITURE: Array<{ file: RegExp; literal: RegExp; why: string }> = [
  {
    file: /(plate-water|bake)\.mjs$/,
    literal: /^#aac9e0$/i,
    why: "the basemap's water when the plan names none — the plate, not furniture",
  },
  {
    file: /hex-grid-spatial-binning-and-hex-cartogram\/render-beat\.mjs$/,
    literal: /^#(0000FF|FF0000)$/i,
    why: "the land/water hit mask, never painted",
  },
  {
    file: /./,
    literal: /^rgba\(0,\s*0,\s*0,\s*0\)$/,
    why: "fully transparent: no colour at all",
  },
];

const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
const LITERAL =
  /#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}(?![0-9A-Fa-f\w])|rgba?\(\s*\d[^)$]*\)|fontFamily\s*[:=]\s*["'`][^"'`$]+["'`]|font-family\s*:\s*[^;"'`${}]*[A-Za-z]{3,}|["'](?:white|black)["']/g;

/** Every colour or font literal a kit source carries outside its comments, less the declared non-furniture. */
export function furnitureLiterals(file: string, source: string) {
  const found: string[] = [];
  strip(source)
    .split("\n")
    .forEach((line, i) => {
      for (const m of line.match(LITERAL) ?? [])
        if (!NOT_FURNITURE.some((n) => n.file.test(file) && n.literal.test(m)))
          found.push(`${file}:${i + 1}: ${m}`);
    });
  return found;
}

describe("a kit's furniture", () => {
  it("should be flagged when a furniture file hard-codes #FFFFFF", () => {
    const fixture = `export const Footer = () => <text fill="#FFFFFF">Source</text>;`;
    expect(furnitureLiterals("craft/web/x/Footer.tsx", fixture)).toEqual([
      "craft/web/x/Footer.tsx:1: #FFFFFF",
    ]);
  });
  it("should be flagged when a furniture file names its own face", () => {
    expect(
      furnitureLiterals(
        "craft/web/x/Footer.tsx",
        `const s = { fontFamily: "Helvetica" };`,
      ),
    ).toHaveLength(1);
  });
  it("should not be flagged for a colour named only in a comment", () => {
    expect(
      furnitureLiterals(
        "craft/web/x/Footer.tsx",
        `// the ground is #111044 on nocturne\nconst a = 1;`,
      ),
    ).toEqual([]);
  });
  it("should carry no colour or font literal in any kit", () => {
    const found = [...new Glob("**/*.{tsx,ts,mjs,jsx}").scanSync(CRAFT)]
      .filter((f) => !f.startsWith("gestures/research/"))
      .flatMap((f) =>
        furnitureLiterals(f, readFileSync(join(CRAFT, f), "utf8")),
      );
    expect(found).toEqual([]);
  });
  it("should take a light ink from a dark direction's ground", () => {
    expect(deriveFurniture("#111044").ink).toBe("#FFFFFF");
  });
});
