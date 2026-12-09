// Rémy, 2026-12-09: every map kit takes the world and its provinces. The static choropleth's camera was Europe's,
// fixed at import, and its join took alpha-3 codes only: a story about Canada's provinces could not be drawn.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const dir = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-choropleth-places-${process.pid}`, "beat");
mkdirSync(dir, { recursive: true });
cpSync(join(CRAFT, "static", "choropleth"), dir, { recursive: true });
cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
afterAll(() => rmSync(join(dir, ".."), { recursive: true, force: true }));

const provinces = ["CA-ON", "CA-QC", "CA-BC", "CA-AB", "CA-MB", "CA-SK", "CA-NS", "CA-NB"];
const beatOf = (codes: string[]) => ({ rows: codes.map((iso, i) => ({ iso, name: iso, value: 10 + i * 7 })), subject: codes[codes.length - 1], format: (v: number) => String(v) });

describe("the static choropleth on a country's provinces", () => {
  it("should join rows keyed by ISO 3166-2", async () => {
    const { loadSubject } = await import(join(dir, "choropleth-machinery.mjs"));
    expect(loadSubject(beatOf(provinces), dir).ranked.length).toBe(provinces.length);
  });
  it("should frame the camera on Canada, not Europe", async () => {
    const { loadSubject } = await import(join(dir, "choropleth-machinery.mjs"));
    const { BEAT } = await import(join(dir, "bake.mjs"));
    loadSubject(beatOf(provinces), dir);
    expect(BEAT.bounds[0][0]).toBeLessThan(-100);
  });
  it("should keep a European study on the worked example's camera", async () => {
    const { loadSubject } = await import(join(dir, "choropleth-machinery.mjs"));
    const { BEAT } = await import(join(dir, "bake.mjs"));
    const { EUROPE_WINDOW } = await import(join(dir, "geo-frame.mjs"));
    loadSubject(beatOf(["FRA", "DEU", "POL", "ESP", "ITA"]), dir);
    expect(BEAT.bounds).toBe(EUROPE_WINDOW);
  });
});
