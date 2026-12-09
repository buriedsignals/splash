// Every map kit reads its places through craft/_shared/places.mjs: the world's countries and, when a beat's keys name
// them, a country's subdivisions (ISO 3166-2). A kit that parsed shapes.geojson itself drew countries only, and a story
// about provinces or states had no map (sealed6-ca-interprovincial-flow, gemma-4-12b, 2026-12-06). Handing the file's
// path to a bake (the land under a basemap) is not a join and stays allowed.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const FORMATS = ["static", "web", "scrolly", "video"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(mjs|ts|tsx)$/.test(f) && !/beat\.example\.mjs$/.test(f)
      ? [p]
      : [];
  });
}

/** The lines of `src` that parse shapes.geojson, or name it as a file the kit reads itself. */
export function directReads(src: string): string[] {
  return src
    .split("\n")
    .filter((l) => /shapes\.geojson/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l))
    .filter(
      (l) =>
        !/["']--countries["']/.test(l) &&
        !/flag\(\s*["']--countries["']/.test(l),
    );
}

describe("map kits read places through places.mjs", () => {
  it("should flag a kit that parses shapes.geojson itself", () => {
    expect(
      directReads(
        'const geo = JSON.parse(readFileSync(join(HERE, "shapes.geojson"), "utf8"));',
      ),
    ).toHaveLength(1);
  });

  it("should let a kit hand the file's path to a bake", () => {
    expect(
      directReads(
        'args: ["--countries", join(HERE, "shapes.geojson"), "--bounds", B],',
      ),
    ).toHaveLength(0);
  });

  it("should find no kit reading shapes.geojson outside places.mjs", () => {
    const offenders = FORMATS.flatMap((f) => files(join(CRAFT, f)))
      .filter((p) => !p.includes("/research/"))
      .flatMap((p) =>
        directReads(readFileSync(p, "utf8")).map(
          (l) => `${relative(CRAFT, p)}: ${l.trim().slice(0, 120)}`,
        ),
      );
    expect(offenders).toEqual([]);
  });
});
