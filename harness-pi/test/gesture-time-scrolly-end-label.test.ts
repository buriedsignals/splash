import { describe, expect, it } from "bun:test";
import { applyTimeState } from "../craft/_shared/gesture-time-scrolly.mjs";

// sealed2-fr-france-italie seeded run 2 (Qwen3.5-9B on Osaurus, 2026-11-26): a name's ring (radius 7) sat at the
// series' last reading and its end label began 6 px right of that reading — the label printed through the ring.
type El = { attrs: Record<string, string>; style: Record<string, string>; textContent: string };
function page(data: object) {
  const els = new Map<string, El>();
  const el = (sel: string): El => {
    if (!els.has(sel)) els.set(sel, { attrs: {}, style: {}, textContent: "", ...dom });
    return els.get(sel)!;
  };
  const dom = {
    setAttribute(this: El, k: string, v: string) { this.attrs[k] = v; },
    getAttribute: () => JSON.stringify(data),
    getBoundingClientRect: () => ({ width: 80, height: 16 }),
  };
  const stage = {
    clientWidth: 800,
    clientHeight: 450,
    querySelector: (s: string) => el(s),
    querySelectorAll: (s: string) => (s.startsWith("[data-pk=") ? [el(s)] : []),
  };
  const root = { querySelector: (s: string) => (s === '[data-part="stage"]' ? stage : el(s)) };
  return { root, el };
}

const series = (name: string, ys: number[]) => ({
  name,
  vals: ys.map(String),
  pts: ys.map((y, j) => [2000 + j, y, y, 0]),
});

describe("time scrolly — end label beside a ringed head", () => {
  it("should start the end label clear of the ring drawn at the series' last reading", () => {
    const { root, el } = page({
      variant: "line", band: false, gaps: [], domain: [0, 4], t0: 2000, t1: 2004, traced: [0],
      yTicks: [], xTicks: [],
      series: [series("Alpha", [1, 2, 3, 2, 3]), series("Beta", [1, 1, 1, 1, 1])],
      plan: [{ k: 0, do: "name", t: 2004, y: 3, series: 0, ring: true }],
      colours: { accent: "#000", accentInk: "#000", ink: "#000", neutral: "#888", light: "#ccc", ring: "#333", ground: "#fff" },
    });
    applyTimeState(root, { x0: 2000, x1: 2004, lead: 1, play: 1, accent0: 1, ring0: 0, back0: 0, g0: 1 }, { resized: true });
    const ring = el('[data-pk="0"]').attrs;
    const label = Number.parseFloat(el('[data-end="0"]').style.left);
    expect(label - (Number(ring.cx) + Number(ring.r))).toBeGreaterThanOrEqual(4);
  });
});
