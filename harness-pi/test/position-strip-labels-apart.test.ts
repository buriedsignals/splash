// sealed2-wp-half-seats (12B, Osaurus, 2026-11-25): a dot strip ringed six countries; Mexico, the UAE and Bolivia sit
// within a point of each other at 50 %, and their codes were printed on top of one another ("ARE/MEX/BOL" read as one
// smudge), as were Nicaragua's and Cuba's. A strip's names step up a line, on a leader, rather than overprint.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";

const { createPosition, modelOf, sceneOf } = familyModule as any;

const text = { lead: () => 14, measure: (t: string) => String(t).length * 7, format: (v: number) => String(v), moments: [] };
const frame = { x: 0, y: 0, width: 960, height: 500 };
const named = [
  { name: "Mexico", code: "MEX", value: 50.2 },
  { name: "United Arab Emirates", code: "ARE", value: 50.0 },
  { name: "Bolivia", code: "BOL", value: 50.8 },
  { name: "Nicaragua", code: "NIC", value: 55.0 },
  { name: "Cuba", code: "CUB", value: 55.7 },
  { name: "Rwanda", code: "RWA", value: 63.8 },
];
const rows = [...named, ...Array.from({ length: 40 }, (_, i) => ({ name: `R${i}`, code: `R${i}`, value: 1 + i }))];

function boxes(rings: string[]) {
  const model = modelOf("dot-strip", { rows, format: (v: number) => String(v), unit: "%" });
  const state = { ...createPosition({ model }).rest(), rings };
  const { prims } = sceneOf({ model, state, frame, text });
  return rings.map((n) => {
    const p = prims.find((q: any) => q.id === `name-${n}`);
    const w = String(p.text).length * 7;
    const x0 = p.anchor === "middle" ? p.x - w / 2 : p.anchor === "end" ? p.x - w : p.x;
    return { n, x0, x1: x0 + w, y0: p.y - 14, y1: p.y };
  });
}

describe("a dot strip's names of close marks", () => {
  it("should never print one name over another", () => {
    const b = boxes(named.map((r) => r.name));
    const clashes = b.flatMap((p, i) => b.slice(i + 1).filter((q) => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1).map((q) => `${p.n}/${q.n}`));
    expect(clashes).toEqual([]);
  });

  it("should keep a lone name right above its mark", () => {
    const [rwa] = boxes(["Rwanda"]);
    const [mex] = boxes(["Mexico"]);
    expect(rwa.y1).toBe(mex.y1);
  });
});
