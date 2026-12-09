// Rémy, 2026-12-09: every map kit takes the world and its provinces. The static tile cartogram drew only the 41
// countries of its designed Europe grid and refused every other code.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const stage = (name: string, from: string) => {
  const dir = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-cartogram-places-${process.pid}`, name);
  mkdirSync(dir, { recursive: true });
  cpSync(from, dir, { recursive: true });
  cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
  return dir;
};
const dir = stage("now", join(CRAFT, "static", "cartogram-area-distortion-and-tile-cartogram"));
afterAll(() => rmSync(join(dir, ".."), { recursive: true, force: true }));

const values = (codes: string[]) => codes.map((code, i) => ({ code, value: 10 + i * 3 }));
const africa = ["NGA", "GHA", "CIV", "SEN", "MLI", "NER", "TCD", "CMR", "KEN", "ETH", "ZAF", "AGO"];
const provinces = ["CA-ON", "CA-QC", "CA-BC", "CA-AB", "CA-MB", "CA-SK", "CA-NS", "CA-NB"];

describe("the static tile cartogram outside its designed grid", () => {
  it("should place every African country on a grid of its own", async () => {
    const { placeTiles } = await import(join(dir, "tile-grid.mjs"));
    expect(placeTiles(values(africa)).tiles.length).toBe(africa.length);
  });
  it("should place Canada's provinces", async () => {
    const { placeTiles } = await import(join(dir, "tile-grid.mjs"));
    expect(placeTiles(values(provinces)).tiles.length).toBe(provinces.length);
  });
  it("should keep Nigeria west of Kenya", async () => {
    const { placeTiles } = await import(join(dir, "tile-grid.mjs"));
    const t = placeTiles(values(africa)).tiles;
    expect(t.find((x: { iso: string }) => x.iso === "NGA").col).toBeLessThan(t.find((x: { iso: string }) => x.iso === "KEN").col);
  });
  it("should weigh a province's territory", async () => {
    const { meansOf } = await import(join(dir, "tile-grid.mjs"));
    expect(meansOf(values(provinces)).widest.code).toBe("CA-QC");
  });
  it("should weigh New Zealand without the projection's antipode", async () => {
    const { meansOf } = await import(join(dir, "tile-grid.mjs"));
    expect(meansOf(values(["AUS", "NZL", "PNG", "FJI", "IDN", "PHL"])).widest.code).toBe("AUS");
  });
  it("should give the worked example's Europe the readings it always had", async () => {
    const { meansOf } = await import(join(dir, "tile-grid.mjs"));
    const eu = values(["FRA", "DEU", "POL", "ESP", "ITA", "SWE", "NOR", "FIN", "GBR", "ROU"]);
    expect(meansOf(eu).byArea.toFixed(6)).toBe(OLD_BY_AREA);
  });
});
// Measured on the kit before this change (HEAD c82fe4e83), on the same ten countries.
const OLD_BY_AREA = "21.939003";
