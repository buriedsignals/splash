import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
import { createGeo } from "../craft/_shared/gesture-family-geo.mjs";
import { stageGeo } from "../craft/_shared/gesture-geo-area-static.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): `{ do: "filter", marks: [] }` opened the list; the
// refusal's fix was to drop it, and the craft stopped after the same failure 3x.
const rows = [
  { key: "ISL", name: "Iceland", value: 46 },
  { key: "FIN", name: "Finland", value: 45.5 },
  { key: "HUN", name: "Hungary", value: 15.6 },
  { key: "CYP", name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland, against 14.7 in Cyprus." };
const input = () => ({
  gestures: [{ do: "filter", marks: [] }, { do: "highlight", mark: "ISL" }],
  geo: createGeo({ variant: "choropleth", rows, breaks: [20, 30, 40] }),
  format: "static",
  claim,
});

describe("a filter that names no place", () => {
  it("should be dropped by the harness", () => {
    expect(stageGeo(input()).valid.map((g: { do: string }) => g.do)).toEqual(["highlight"]);
  });

  it("should still be refused in a measurement", () => {
    expect(() => strictly(() => stageGeo(input()))).toThrow(/names none/);
  });
});

// The next seeded run: `{ do: "filter", marks: rows.map((r) => r.key) }`, every place, refused three times.
describe("a filter that keeps every place", () => {
  const all = () => ({ ...input(), gestures: [{ do: "filter", marks: rows.map((r) => r.key) }, { do: "highlight", mark: "ISL" }] });
  it("should be dropped by the harness", () => {
    expect(stageGeo(all()).valid.map((g: { do: string }) => g.do)).toEqual(["highlight"]);
  });

  it("should still be refused in a measurement", () => {
    expect(() => strictly(() => stageGeo(all()))).toThrow(/keeps every place/);
  });
});
