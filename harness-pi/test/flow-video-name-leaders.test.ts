// sealed6-ca-interprovincial-flow video (qwen3.5-9b, 2026-12-09): the names kept apart from each other landed far from
// their bands' ends — "Newfoundland and Labrador 7k" some 170 px above its dot, "Prince Edward Island 5k" 110 px under
// its own, beside New Brunswick's — and nothing tied a name to its dot. A name pushed off its dot gets a leader to it.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// The kit imports #shared/…, which resolves under the bench root (as a staged beat does).
const at = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-name-leaders-${process.pid}`);
afterAll(() => rmSync(at, { recursive: true, force: true }));
mkdirSync(at, { recursive: true });
for (const dir of [join(import.meta.dir, "..", "craft", "_shared"), join(import.meta.dir, "..", "craft", "video", "flow-map-route-and-origin-destination")])
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".mjs"))) cpSync(join(dir, f), join(at, f));
const { leaderOf, withNames } = await import(join(at, "map-plan.mjs"));

const box = { x: 100, y: 100, width: 80, height: 20 };

describe("a destination's name", () => {
  it("should take no leader when it stands beside its dot", () => {
    expect(leaderOf({ x: 96, y: 110 }, box, 14)).toBeNull();
  });
  it("should take a leader ending short of its box when pushed off its dot", () => {
    const l = leaderOf({ x: 140, y: 300 }, box, 14);
    expect([l?.[0].y, Math.round(l?.[1].y ?? 0)]).toEqual([300, 122]);
  });
  it("should draw its leader as a map layer bound to its own name", () => {
    const plan = { layers: [{ id: "node" }] };
    const out = withNames(plan, {
      names: [{ code: "CA-NL", seat: [-57, 49], at: [-57, 53], leader: [[-57, 49], [-57, 52.5]], text: "NL", ink: "#000", halo: 2, haloColour: "#fff" }],
      colours: { node: "#000", ground: "#fff", text: { name: "#333" } },
      axis: { fontSize: 15, letterSpacing: 0, fontFamily: "Source Sans 3", fontWeight: 400, fontStyle: "normal" },
      dotR: 4,
    });
    const leader = out.layers.find((l: any) => l.id === "leader-CA-NL");
    expect(leader?.bindings?.["line-opacity"]).toEqual({ $state: "nameCA-NL" });
  });
});
