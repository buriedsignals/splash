// sealed6-ca-interprovincial-flow's direction is set in Source Sans 3, which MapTiler does not serve: the static
// choropleth's bake asked for "Source Sans 3 Bold", got Noto Sans back, and refused the map (2026-12-09). Every map
// label now stands in with a served family on its own ladder.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const dir = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-map-face-${process.pid}`);
mkdirSync(dir, { recursive: true });
cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("a map label set in a house face MapTiler does not serve", () => {
  it("should ask for Source Sans 3 under the name MapTiler serves it by", async () => {
    const { mapFace } = await import(join(dir, "map-face.mjs"));
    expect(mapFace({ fontFamily: "Source Sans 3", fontWeight: 600 })).toBe("Source Sans Pro Bold");
  });
  it("should ask for a weight that name is served in", async () => {
    const { mapFace } = await import(join(dir, "map-face.mjs"));
    expect(mapFace({ fontFamily: "Source Sans 3", fontWeight: 500 })).toBe("Source Sans Pro Regular");
  });
  it("should stand in for a house face MapTiler does not serve at all", async () => {
    const { mapFace } = await import(join(dir, "map-face.mjs"));
    expect(mapFace({ fontFamily: "Helvetica Neue", fontWeight: 400 })).not.toMatch(/^Helvetica/);
  });
  it("should keep a served family as it is", async () => {
    const { mapFace } = await import(join(dir, "map-face.mjs"));
    expect(mapFace({ fontFamily: "Open Sans", fontWeight: 700 })).toBe("Open Sans Bold");
  });
  it("should leave no map kit asking MapTiler for the register's own family", () => {
    const kits = ["static", "web", "scrolly", "video"].flatMap((f) =>
      readdirSync(join(CRAFT, f)).flatMap((k) => {
        try {
          return readdirSync(join(CRAFT, f, k)).filter((n) => n.endsWith(".mjs")).map((n) => join(CRAFT, f, k, n));
        } catch {
          return [];
        }
      }),
    );
    const direct = kits.filter((p) => /maptilerFace\(/.test(readFileSync(p, "utf8")));
    expect(direct).toEqual([]);
  });
});
