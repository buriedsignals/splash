// sealed2-fr-world-halved web (12B, Osaurus, 2026-11-26): every slope fell, and each 2023 label was lifted above its
// point — where its own line arrives from the upper left. The line struck through "4.06 Africa" and "1.88 Asia", and
// Africa's ring cut the last letter of its name. A label sits on the side its line leaves free, and clears a ring.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";

const { createPosition, modelOf, sceneOf } = familyModule as any;

const LEAD = 28;
const CHAR = 7;
const text = {
  web: true,
  lead: () => LEAD,
  measure: (t: string) => String(t).length * CHAR,
  format: (v: number) => v.toFixed(2),
  moments: ["1950", "2023"],
  delta: (v: number) => v.toFixed(2),
};
const frame = { x: 0, y: 0, width: 1400, height: 560 };
const rows = [
  { name: "Africa", from: 6.44, to: 4.06 },
  { name: "Asia", from: 5.66, to: 1.88 },
  { name: "World", from: 4.85, to: 2.25 },
  { name: "Riser", from: 2.1, to: 3.4 },
];

function scene() {
  const model = modelOf("slope-slopegraph", { rows, format: (v: number) => v.toFixed(2), unit: "" });
  const position = createPosition({ model });
  const state = position.with(position.rest(), { accent: ["World"], rings: ["Africa"] });
  return sceneOf({ model, state, frame, text }).prims;
}

const prims = scene();
const byId = new Map(prims.map((p: any) => [p.id, p]));
const labels = prims.filter((p: any) => p.kind === "text" && p.o > 0.001 && /^(v0|name)-/.test(p.id));

function box(p: any) {
  const w = String(p.text).length * CHAR;
  const left = p.anchor === "end" ? p.x - w : p.anchor === "middle" ? p.x - w / 2 : p.x;
  return { left, right: left + w, top: p.y - LEAD * 0.35, bottom: p.y + LEAD * 0.35 };
}

describe("a slopegraph's end labels inside the rails", () => {
  it("should never set a label across its own line", () => {
    const struck = labels.filter((p: any) => {
      const link = byId.get(`link-${p.id.replace(/^(v0|name)-/, "")}`) as any;
      const b = box(p);
      const yAt = (x: number) => link.y1 + ((x - link.x1) / (link.x2 - link.x1)) * (link.y2 - link.y1);
      const ys = [b.left, b.right].map((x) => yAt(Math.min(Math.max(x, link.x1), link.x2)));
      return Math.max(...ys) > b.top && Math.min(...ys) < b.bottom;
    }).map((p: any) => p.id);
    expect(struck).toEqual([]);
  });

  it("should keep a ringed row's label clear of its ring", () => {
    const ring = byId.get("ring-Africa") as any;
    expect(box(byId.get("name-Africa")).right).toBeLessThanOrEqual(ring.cx - ring.r - 2);
  });
});
