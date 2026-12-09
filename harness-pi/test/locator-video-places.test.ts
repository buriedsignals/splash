// Rémy, 2026-12-09: every map kit takes the world and its provinces. The video locator read the country file itself,
// so a subject keyed by a province (CA-ON) found no place, and the tint joined MapTiler's level-0 countries only.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const dir = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-locator-places-${process.pid}`, "beat");
mkdirSync(dir, { recursive: true });
cpSync(join(CRAFT, "video", "locator"), dir, { recursive: true });
cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
afterAll(() => rmSync(join(dir, ".."), { recursive: true, force: true }));
const { mapOf, subjectOf } = await import(join(dir, "subject.mjs"));
const { mapPlanFor } = await import(join(dir, "map-plan.mjs"));

const toronto = { lon: -79.38, lat: 43.65, name: "Toronto", priority: 100 };

describe("the video locator on a country's provinces", () => {
  it("should read a point inside Ontario as CA-ON, not as Canada", () => {
    expect(mapOf(dir, ["CA-ON"]).countryOf(toronto.lon, toronto.lat)).toBe("CA-ON");
  });
  it("should still read a point as its country when no province is named", () => {
    expect(mapOf(dir, []).countryOf(toronto.lon, toronto.lat)).toBe("CAN");
  });
  it("should accept a province as the place the map tints", () => {
    const beat = { subject: toronto, country: "CA-ON", areas: { "CA-ON": "Ontario" }, places: [] };
    let message = "";
    try {
      subjectOf(beat, mapOf(dir, ["CA-ON"]));
    } catch (e) {
      message = String((e as Error).message);
    }
    expect(message).not.toMatch(/^country is|has no place for/);
  });
  it("should tint a province from its own outline", () => {
    const shape = mapOf(dir, ["CA-ON"]).geo.features.find((f: { properties: { iso: string } }) => f.properties.iso === "CA-ON");
    const cameras = { whole: { center: [0, 0], zoom: 1 }, close: { center: [0, 0], zoom: 2 } };
    const plan = mapPlanFor({ station: [toronto.lon, toronto.lat], overviewName: { at: [0, 0], text: "x" }, colours: { text: { area: "#000" } }, strokes: {}, rings: { far: 1, near: 1 }, dotR: 1, registers: { area: { fontFamily: "Noto Sans", fontWeight: 400, fontSize: 20, letterSpacing: 0 } }, cameras, focusIso2: "CA", focusShape: shape });
    const story = plan.layers.find((l: { id: string }) => l.id === "story");
    expect(story.data?.features?.[0]?.geometry?.type).toBe(shape.geometry.type);
  });
});
