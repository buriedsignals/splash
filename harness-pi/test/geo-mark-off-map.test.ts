import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
// @ts-expect-error untyped kit module
import { createGeo } from "../craft/_shared/gesture-family-geo.mjs";
// @ts-expect-error untyped kit module
import { stageGeo } from "../craft/_shared/gesture-geo-area-static.mjs";

// sealed2-wp-europe-map seeded (12B on Osaurus, 2026-11-26): the beat's rows held every country of the world; the map
// of Europe left out 116 of them, but a filter's marks still named the countries above 45 per cent worldwide — Cuba,
// Nicaragua, Mexico. The fix offered was the closest drawn place to each: "CUB" → Cyprus, five others → Iran.
const ROWS = [
  { key: "ISL", name: "Iceland", value: 46 },
  { key: "FIN", name: "Finland", value: 45.5 },
  { key: "SWE", name: "Sweden", value: 45 },
  { key: "CYP", name: "Cyprus", value: 14.7 },
  { key: "IRN", name: "Iran", value: 5.6 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament, against 14.7 per cent in Cyprus." };
const geo = () => createGeo({ variant: "choropleth", rows: ROWS, breaks: [20, 30, 40], leftOut: [{ key: "CUB", name: "Cuba" }, { key: "MEX", name: "Mexico" }] });
const staged = (marks: string[]) => {
  try {
    strictly(() => stageGeo({ gestures: [{ do: "filter", marks }], geo: geo(), format: "static", claim }));
    return marks;
  } catch (e: any) {
    return e.fix?.set?.value;
  }
};

describe("a mark the map leaves out", () => {
  it("should be dropped from the marks, not replaced by the closest drawn place", () => {
    expect(staged(["CUB", "ISL", "MEX", "FIN", "SWE"])).toEqual(["Iceland", "Finland", "Sweden"]);
  });

  it("should be dropped when named by its printed name", () => {
    expect(staged(["Cuba", "ISL", "FIN"])).toEqual(["Iceland", "Finland"]);
  });

  it("should still offer the closest drawn place for a name no row gave", () => {
    expect(staged(["Cyprys", "ISL"])).toEqual(["Cyprus", "Iceland"]);
  });
});

describe("a gesture on one place the map leaves out", () => {
  it("should be removed, not moved to the closest drawn place", () => {
    let fix: any;
    try {
      strictly(() => stageGeo({ gestures: [{ do: "highlight", mark: "ISL" }, { do: "name", mark: "CUB" }], geo: geo(), format: "static", claim }));
    } catch (e: any) {
      fix = e.fix;
    }
    expect(fix).toEqual({ remove: 1 });
  });
});

// The same rerun's notes line read "Iceland: 46% · Finland: 45.5%" — each note at one precision, the two together not.
describe("readings printed by different notes of one plate", () => {
  it("should be printed at one precision", () => {
    let fix: any;
    try {
      strictly(() => stageGeo({ gestures: [{ do: "highlight", mark: "ISL", note: "Iceland: 46%" }, { do: "highlight", mark: "FIN", note: "Finland: 45.5%" }], geo: geo(), format: "static", claim }));
    } catch (e: any) {
      fix = e.fix;
    }
    expect(fix).toEqual({ set: { index: 0, field: "note", value: "Iceland: 46.0%" } });
  });

  it("should leave a count in another note whole", () => {
    expect(() => strictly(() => stageGeo({ gestures: [{ do: "filter", marks: ["ISL", "FIN", "SWE"], note: "3 countries above 45%" }, { do: "highlight", mark: "FIN", note: "Finland: 45.5%" }], geo: geo(), format: "static", claim }))).not.toThrow(/two precisions/);
  });
});
