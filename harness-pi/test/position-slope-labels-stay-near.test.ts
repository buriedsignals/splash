// sealed2-fr-world-halved web (12B, 2026-11-24): nine slopes whose 1950 ends crowd between 5.6 and 7.3. The end
// labels dodged one another down the rail until "4.85" sat 50 px under World's point and the 5.6–6.7 values could
// not be told apart: a column of numbers no reader could match to a line. A label printed beside a rail sits by
// its own point; an unmarked row whose label cannot is drawn without it, and a marked row always keeps its own.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";

const { createPosition, modelOf, sceneOf } = familyModule as any;

const LEAD = 28;
const text = {
  web: true,
  lead: () => LEAD,
  measure: (t: string) => String(t).length * 7,
  format: (v: number) => v.toFixed(2),
  moments: ["1950", "2023"],
  delta: (v: number) => v.toFixed(2),
};
const frame = { x: 0, y: 0, width: 1400, height: 560 };
const rows = [
  { name: "Afghanistan", from: 7.25, to: 4.84 },
  { name: "Mexico", from: 6.71, to: 1.91 },
  { name: "Africa", from: 6.44, to: 4.06 },
  { name: "Nigeria", from: 6.42, to: 4.48 },
  { name: "Brazil", from: 6.12, to: 1.62 },
  { name: "Asia", from: 5.81, to: 1.88 },
  { name: "India", from: 5.73, to: 1.98 },
  { name: "China", from: 5.66, to: 1.0 },
  { name: "World", from: 4.85, to: 2.25 },
];

function scene() {
  const model = modelOf("slope-slopegraph", {
    rows,
    format: (v: number) => v.toFixed(2),
    unit: "",
  });
  const position = createPosition({ model });
  const state = position.with(position.rest(), {
    accent: ["World"],
    rings: ["Africa"],
  });
  return sceneOf({ model, state, frame, text }).prims;
}

describe("a slopegraph's end labels on a crowded rail", () => {
  const prims = scene();
  const byId = new Map(prims.map((p: any) => [p.id, p]));
  const printed = prims.filter(
    (p: any) => p.kind === "text" && p.o > 0.001 && /^(v0|name)-/.test(p.id),
  );

  it("should print every label within two lines of its own point", () => {
    const far = printed
      .map((p: any) => {
        const [side, name] = [
          p.id.startsWith("v0-") ? "p0" : "p1",
          p.id.replace(/^(v0|name)-/, ""),
        ];
        return {
          id: p.id,
          off: Math.abs(p.y - (byId.get(`${side}-${name}`) as any).cy),
        };
      })
      .filter((d: any) => d.off > LEAD * 2);
    expect(far).toEqual([]);
  });
  it("should keep both labels of the rows a gesture marks", () => {
    const ids = printed.map((p: any) => p.id);
    expect(
      ["v0-World", "name-World", "v0-Africa", "name-Africa"].every((id) =>
        ids.includes(id),
      ),
    ).toBe(true);
  });
});
