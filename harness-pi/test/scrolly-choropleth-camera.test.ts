import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// As the driver materialises a kit: the kit's file, then the shared file it imports beside it.
const HARNESS = resolve(import.meta.dirname, "..");
const at = mkdtempSync(join(tmpdir(), "scrolly-camera-"));
afterAll(() => rmSync(at, { recursive: true, force: true }));
cpSync(join(HARNESS, "craft", "scrolly", "choropleth", "seats.mjs"), join(at, "seats.mjs"));
cpSync(join(HARNESS, "craft", "_shared", "geo-frame.mjs"), join(at, "geo-frame.mjs"));
const { cameraBounds, computeSeats } = await import(join(at, "seats.mjs"));

// sealed4 Qwen story 2 (2026-11-29): the per-type scrolly choropleth refused Angola, its camera holding Europe only
// (25° W–42° E, 34°–68° N). Any African study reproduces it; here, five countries of the shared world file.
const geo = JSON.parse(readFileSync(join(HARNESS, "craft", "_shared", "shapes.geojson"), "utf8"));
const AFRICA = ["AGO", "NGA", "ZAF", "EGY", "KEN"];
const EUROPE = ["FRA", "DEU", "ALB", "ESP", "POL"];

describe("the scrolly choropleth's whole-map camera", () => {
  it("should hold every country of an African study set", () => {
    const [[w, s], [e, n]] = cameraBounds(geo, AFRICA);
    expect([w < 2.7, e > 41.9, s < -34.8, n > 31.6]).toEqual([true, true, true, true]);
  });

  it("should keep the worked example's camera for a European study set", () => {
    expect(cameraBounds(geo, EUROPE)).toEqual([[-25, 34], [42, 68]]);
  });

  it("should seat every country of an African study set at that camera", async () => {
    const seats = await computeSeats({ geo, study: new Set(AFRICA), bounds: cameraBounds(geo, AFRICA) });
    expect(Object.keys(seats).sort()).toEqual([...AFRICA].sort());
  });
});

// Found rendering the African study above (2026-11-29): a study set where every country reports emitted a "missing"
// layer filtered on ["match", …, [], …], which MapLibre rejects, so the plan refused.
describe("the scrolly choropleth's plan", () => {
  const plan = (missing: { iso2: string }[]) => {
    const { choroplethPlan } = require(join(HARNESS, "craft", "scrolly", "choropleth", "plan.mjs"));
    return choroplethPlan({
      tints: { water: "#cde", land: "#eee" }, classFills: ["#fee", "#f00"], missingFill: "#ddd", border: { studied: "#999", other: "#bbb", width: 0.5 },
      shares: { AO: 95, NG: 20 }, breaks: [50], top: ["AO"], odd: { seat: [17, -12], text: "Angola" }, neighbours: [], missing, waters: [],
      words: { top: [] }, cameras: [], statesForCards: [], referenceWidth: 1280, referenceHeight: 973, ringDegrees: 1,
      fonts: { annot: "A", annotSize: 12, annotTracking: 0, waterInk: "#00f", axis: "A", axisSize: 12, axisTracking: 0, accentInk: "#f00", topInk: "#000", topHalo: "#fff", ink: "#000" },
    });
  };

  it("should emit no layer for countries with no reading when every country reports", () => {
    expect(plan([]).layers.map((l: { id: string }) => l.id)).not.toContain("missing");
  });

  it("should emit the layer when a country has no reading", () => {
    expect(plan([{ iso2: "TD" }]).layers.map((l: { id: string }) => l.id)).toContain("missing");
  });
});
