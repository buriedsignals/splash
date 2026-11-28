// sealed3-ur-china-india (Qwen3.5-9B, Osaurus, 2026-11-27): four context rows ran 100 → 100, one line drawn over the
// other, and only "Monaco" was printed — the standfirst counted four others, the reader saw one. Rows drawn on one
// line share one label, and that label names them.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";

const { createPosition, modelOf, sceneOf } = familyModule as any;

const text = {
  lead: () => 28,
  measure: (t: string) => String(t).length * 7,
  format: (v: number) => v.toFixed(0),
  moments: ["1950", "2025"],
  delta: (v: number) => v.toFixed(0),
};
const rows = [
  { name: "India", from: 17.2, to: 35.7 },
  { name: "China", from: 11.2, to: 66.3 },
  { name: "Monaco", from: 100, to: 100 },
  { name: "Singapore", from: 100, to: 100 },
  { name: "Gibraltar", from: 100, to: 100 },
  { name: "Bermuda", from: 100, to: 100 },
];

function labels(wide: boolean) {
  const model = modelOf("slope-slopegraph", { rows, format: (v: number) => v.toFixed(0), unit: "" });
  const position = createPosition({ model });
  const state = position.with(position.rest(), { accent: ["India"], rings: ["China"] });
  const prims = sceneOf({ model, state, frame: { x: 0, y: 0, width: wide ? 1400 : 900, height: 520 }, text: { ...text, web: !wide } }).prims;
  return prims.filter((p: any) => p.kind === "text" && p.o > 0.001 && /^name-/.test(p.id)).map((p: any) => String(p.text));
}

describe("a slopegraph's rows drawn on one line", () => {
  it("should account for every coinciding row in the printed label, named or counted", () => {
    const shared = labels(true).find((t) => t.includes("Monaco")) ?? "";
    const named = ["Monaco", "Singapore", "Gibraltar", "Bermuda"].filter((n) => shared.includes(n)).length;
    expect(named + Number(shared.match(/\+(\d+)$/)?.[1] ?? 0)).toBe(4);
  });

  it("should print one label for the shared line, not one over another", () => {
    expect(labels(true).filter((t) => /Monaco|Singapore|Gibraltar|Bermuda/.test(t))).toHaveLength(1);
  });

  it("should do the same inside the rails on a web page", () => {
    expect(labels(false).filter((t) => /Monaco|Singapore|Gibraltar|Bermuda/.test(t))).toHaveLength(1);
  });
});
