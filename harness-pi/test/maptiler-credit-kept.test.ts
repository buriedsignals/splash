// A live-map kit refuses a source form without « © MapTiler © OpenStreetMap », and applyStoryboard replaces the beat's
// forms with the storyboard's credit: every per-type video map kit refused every beat whose storyboard named a credit
// (found rendering sealed6-ca-interprovincial-flow by hand, 2026-12-09). A kit that demands the attribution hands it
// to applyStoryboard, which keeps it on every form.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const kits = ["static", "web", "scrolly", "video"].flatMap((f) => readdirSync(join(CRAFT, f)).map((k) => join(CRAFT, f, k, "render-beat.mjs"))).filter(existsSync);

describe("a kit that demands the basemap's attribution keeps it through the storyboard", () => {
  it("should pass basemap to applyStoryboard wherever a source without MapTiler is refused", () => {
    const missing = kits.filter((p) => {
      const s = readFileSync(p, "utf8");
      return /\/MapTiler\/\.test/.test(s) && /applyStoryboard\(beat, HERE\)/.test(s);
    });
    expect(missing.map((p) => p.slice(CRAFT.length + 1))).toEqual([]);
  });
});
