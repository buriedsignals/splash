// sealed6-ca-interprovincial-flow, rendered by hand (2026-12-09): "Newfoundland and Labrador 3.3k" stood 600 px west of
// its seat. When no clear place lies against the seat, placePills took the nearest of a few candidates — the seat's own
// and the edges of what was already placed — anywhere on the stage. It now tries rings around the seat first.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// The kits import #shared/…, which resolves under the bench root (as a staged beat does).
const root = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-name-near-seat-${process.pid}`);
afterAll(() => rmSync(root, { recursive: true, force: true }));
const stage_ = async (kit: string) => {
  const at = join(root, kit);
  mkdirSync(at, { recursive: true });
  cpSync(join(import.meta.dir, "..", "craft", "video", kit, "scene.mjs"), join(at, "scene.mjs"));
  return (await import(join(at, "scene.mjs"))).placePills;
};
const flowPills = await stage_("flow-map-route-and-origin-destination");
const locatorPills = await stage_("locator");

const stage = { width: 2000, height: 1000 };
// A wide band runs down through the seat: no name may cross it.
const allowed = (b: { x: number; width: number }) => b.x + b.width <= 900 || b.x >= 1100;
// Something far off on the left, whose edges are the only other candidates.
const obstacles = [{ x: 100, y: 480, width: 50, height: 40 }];
const item = { key: "NL", cx: 1000, cy: 500, width: 200, height: 30 };

describe("a name with no clear place against its seat", () => {
  for (const [kit, placePills] of [["flow", flowPills], ["locator", locatorPills]] as const)
    it(`should stand beside the band, not across the stage (${kit})`, () => {
      const at = placePills([item], stage, 2, { obstacles, allowed })["NL"];
      expect(Math.abs(at.x + item.width / 2 - item.cx)).toBeLessThan(400);
    });
});
