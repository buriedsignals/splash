import { strictly } from "../craft/_shared/gesture-core.mjs";
// The Geo family's AREA maps (choropleth, tile cartogram, hex cartogram, dot density): the adapter, the four
// schedulers, and the family rules, on each type's own proof data.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { applyFix, GestureRefusal } from "../craft/_shared/gesture-core.mjs";
import * as registry from "../craft/_shared/gesture-registry.mjs";
import * as family from "../craft/_shared/gesture-family-geo.mjs";
import * as staticGeo from "../craft/_shared/gesture-geo-area-static.mjs";
import * as webGeo from "../craft/_shared/gesture-geo-area-web.mjs";
import * as videoGeo from "../craft/_shared/gesture-geo-area-video.mjs";
import * as scrollyGeo from "../craft/_shared/gesture-geo-area-scrolly.mjs";
import * as shapesGeo from "../craft/_shared/gesture-geo-area-shapes.mjs";
import * as runGeo from "../craft/_shared/gesture-geo-area-run.mjs";
// @ts-expect-error untyped kit module
import { COUNTRY_AREA_KM2 } from "../craft/_shared/country-areas.mjs";

// The .mjs modules carry JSDoc, not types: read them as untyped.
const { FAMILIES } = registry as any;
const { createGeo, fitCamera, geoGesturesOf, registerGeoVariant, roundBreaks, zoomFactor } = family as any;
const { calloutForms, composeGeoStatic, stageGeo } = staticGeo as any;
const { scheduleGeoWeb } = webGeo as any;
const { geoFrameState, scheduleGeoVideo, tileRegister } = videoGeo as any;
const { applyGeoAreaState, scheduleGeoScrolly } = scrollyGeo as any;
const { gridCodes, layoutCells } = shapesGeo as any;

const PROOF = join(import.meta.dirname, "..", "..", "proof");
const csv = (path: string) => {
  const [head, ...lines] = readFileSync(path, "utf8")
    .replace(/\r/g, "")
    .trim()
    .split("\n")
    .map((l) => l.split(","));
  return lines.map((l) => Object.fromEntries(head.map((h, i) => [h, l[i]])));
};
const n = (v: string | undefined) => Number(v || 0);

function lowCarbon() {
  return csv(join(PROOF, "static-choropleth-europe-lowcarbon", "data.csv")).map(
    (r) => {
      const clean = [
        "hydro",
        "wind",
        "solar",
        "bioenergy_stacked",
        "other_renewables",
        "nuclear",
      ].reduce((s, k) => s + n(r[`${k}_generation__twh`]), 0);
      const total =
        clean +
        ["gas", "coal", "oil"].reduce(
          (s, k) => s + n(r[`${k}_generation__twh`]),
          0,
        );
      return {
        key: r.code,
        name: r.entity,
        value: total > 0 ? (clean / total) * 100 : null,
      };
    },
  );
}
function protection() {
  const pop = new Map(
    csv(join(PROOF, "static-hex-grid-europe-protection", "population.csv")).map(
      (r) => [r.code, n(r.population_2023)],
    ),
  );
  return [
    ...csv(
      join(PROOF, "static-hex-grid-europe-protection", "protection.csv"),
    ).map((r) => ({
      key: r.code,
      name: r.entity,
      value: (n(r.people) / pop.get(r.code)!) * 1000,
    })),
    { key: "UKR", name: "Ukraine", value: null },
  ];
}
function stations() {
  const counts = new Map<string, number>();
  for (const r of csv(
    join(PROOF, "static-dot-density-europe-stations", "stations.csv"),
  ))
    counts.set(r.fuel, (counts.get(r.fuel) ?? 0) + 1);
  return [...counts].map(([key, value]) => ({ key, name: key, value }));
}

const LOWCARBON = {
  takeaway:
    "Seven European countries clear 94 % low-carbon electricity: six in the north-west, and Albania",
};
const HEX = {
  takeaway:
    "Per inhabitant it is not Germany: Czechia hosts 36.1 Ukrainians per 1,000 inhabitants",
  subject: "Czechia",
};
const DOTS = {
  takeaway:
    "72 reactors among 8,900 low-carbon stations, and a third of the capacity",
};

const choropleth = () =>
  createGeo({
    variant: "choropleth",
    rows: lowCarbon(),
    breaks: [40, 55, 70, 85, 94],
  });
const above = (geo: any, floor: number) =>
  geo.marks.filter((m: any) => m.value >= floor).map((m: any) => m.key);
const refusalOf = (f: () => unknown) => {
  try {
    strictly(f);
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
  throw new Error("expected a refusal");
};

describe("the geo family", () => {
  it("should register geo as a non-additive family", () => {
    expect(FAMILIES.geo.additive).toBe(false);
  });
  it("should refuse a bracket because map values do not add up", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "bracket", marks: ["ALB", "NOR"] }],
        geo: choropleth(),
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.message).toContain("not available");
  });
  it("should let another map variant register its own gestures", () => {
    registerGeoVariant("test-point-map", {
      gestures: ["name", "trace"],
      basemap: "live",
      seat: "point",
    });
    expect(geoGesturesOf("test-point-map")).toEqual(["name", "trace"]);
  });
  it("should refuse trace on an area map with a fix that drops it", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "trace", mark: "ALB" }],
        geo: choropleth(),
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.fix).toEqual({ remove: 0 });
  });
  it("should leave a country with no value out of the marks", () => {
    expect(choropleth().marks.some((m: any) => m.key === "UKR")).toBe(false);
  });
  it("should refuse a gesture on a country the source does not report", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "name", mark: "UKR" }],
        geo: choropleth(),
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.field).toBe("gestures[0].mark");
  });
  it("should derive round breaks that rise", () => {
    const b = roundBreaks([3, 17, 41, 88]);
    expect(b.every((x: number, i: number) => i === 0 || x > b[i - 1])).toBe(true);
  });
  it("should print a close-up's factor from two cameras", () => {
    const whole = fitCamera(
      [
        [-25, 34],
        [42, 68],
      ],
      { width: 960, height: 540 },
    );
    const close = fitCamera(
      [
        [19, 39.5],
        [21, 42.5],
      ],
      { width: 960, height: 540 },
    );
    expect(zoomFactor(whole, close)).toBeGreaterThan(5);
  });
  it("should refuse words at a camera nobody measured", () => {
    const geo = createGeo({
      variant: "choropleth",
      rows: lowCarbon(),
      breaks: [40, 55, 70, 85, 94],
      seats: { whole: { ALB: { x: 1, y: 2 } } },
    });
    expect(() => geo.seat("ALB", "closeUp")).toThrow("measured");
  });
});

describe("choropleth", () => {
  // gx-cartogram scrolly (Qwen3.5-9B, mvq88): a filter with no marks, noted "40 sur 41" for the places with data; the
  // count check read it as keeping 0 places and offered "40 sur 0".
  it("should refuse a filter with no marks at its marks, not rewrite its count to 0", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "filter", note: "Seuls les pays dont la production est rapportée : 40 sur 41." }],
        geo: choropleth(),
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect([e.field, e.fix]).toEqual(["gestures[0].marks", { remove: 0 }]);
  });
  it("should accept a filter whose note states the class floor its places sit at", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const out = stageGeo({
      gestures: [
        {
          do: "filter",
          marks: keys,
          note: `${keys.length} countries at 94 % or more`,
        },
      ],
      geo,
      format: "static",
      claim: LOWCARBON,
    });
    expect(out.valid[0].note).toBe(`${keys.length} countries at 94 % or more`);
  });
  // gx-choropleth static (2026-11-14): the 12B's "7 pays à 99 % ou plus" passed on Sweden's 98.8 % (rounded) though
  // France, kept, is at 94.9 %; Qwen's true "94 % ou plus" was refused for "95" — the kept rows' minimum, rounded up.
  it("should refuse a threshold the kept places do not all reach, offering one that is true", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "filter", marks: keys, note: `${keys.length} countries at 99 % or more` }],
        geo,
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.fix).toEqual({ set: { index: 0, field: "note", value: `${keys.length} countries at 94 % or more` } });
  });
  // Qwen (2026-11-14, re-run): marks listed by hand left France (94.9 %) out under "6 pays à 94 % ou plus"; the note
  // was then repaired to "95", and the plate greyed France under a title of seven at 94. The filter is the error.
  it("should add the places left out that reach a stated threshold, keeping the threshold", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const fewer = keys.filter((k) => k !== "FRA");
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "filter", marks: fewer, note: `${fewer.length} countries at 94 % or more` }],
        geo,
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.fix).toEqual({ set: { index: 0, field: "marks", value: [...fewer, "FRA"] } });
  });
  it("should accept a true threshold that is not a class limit", () => {
    const geo = createGeo({ variant: "choropleth", rows: lowCarbon(), breaks: [40, 55, 70, 85, 95] });
    const keys = above(geo, 94);
    const out = stageGeo({
      gestures: [{ do: "filter", marks: keys, note: `${keys.length} countries at 94 % or more` }],
      geo,
      format: "static",
      claim: LOWCARBON,
    });
    expect(out.valid[0].note).toBe(`${keys.length} countries at 94 % or more`);
  });
  it("should refuse a filter's count that is not the number of places it keeps", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const e = refusalOf(() =>
      stageGeo({
        gestures: [
          {
            do: "filter",
            marks: keys,
            note: `${keys.length - 2} countries at 94 % or more`,
          },
        ],
        geo,
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.fix).toEqual({
      set: {
        index: 0,
        field: "note",
        value: `${keys.length} countries at 94 % or more`,
      },
    });
  });
  it("should refuse the class floor stated as one place's own value", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const e = refusalOf(() =>
      stageGeo({
        gestures: [
          {
            do: "filter",
            marks: keys,
            note: `${keys.length} countries at 94 % or more`,
          },
          { do: "name", mark: "ALB", note: "Albania, 94 %" },
        ],
        geo,
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.field).toBe("gestures[1].note");
  });
  it("should refuse a reference off the class floors, offering the nearest break", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "reference", value: 90 }],
        geo: choropleth(),
        format: "static",
        claim: LOWCARBON,
      }),
    );
    expect(e.fix).toEqual({ set: { index: 0, field: "value", value: 94 } });
  });
  // sealed-cm-map-2024 (12B, 2026-11-23): a reference with no value was refused as "undefined is not one of the class
  // limits … set breaks to include undefined", three times; the model never learned the value was missing.
  it("should name a reference's missing value as missing, never as undefined", () => {
    const e = refusalOf(() =>
      stageGeo({ gestures: [{ do: "reference" }], geo: choropleth(), format: "static", claim: LOWCARBON }),
    );
    expect(e.message).not.toContain("undefined");
  });
  it("should offer a class limit for a reference that has no value", () => {
    const e = refusalOf(() =>
      stageGeo({ gestures: [{ do: "reference" }], geo: choropleth(), format: "static", claim: LOWCARBON }),
    );
    expect(e.message).toContain(`give value ${e.fix.set.value}`);
  });
  it("should compose distinct plate fields for a filter, a name and a reference", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const { staged } = stageGeo({
      gestures: [
        { do: "filter", marks: keys },
        { do: "name", mark: "ALB" },
        { do: "reference", value: 94, note: "the 94 % floor" },
      ],
      geo,
      format: "static",
      claim: LOWCARBON,
      stage: (v: any) => composeGeoStatic({ valid: v, geo }),
    });
    expect([
      staged.accent,
      staged.stepBack.length > 0,
      staged.floorValue,
      staged.named,
    ]).toEqual(["ALB", true, 94, ["ALB"]]);
  });
  it("should repair a false figure into the drawn one", () => {
    const out = stageGeo({
      gestures: [{ do: "name", mark: "ALB", note: "Albania, 80.0 %" }],
      geo: choropleth(),
      format: "static",
      claim: LOWCARBON,
      repair: true,
    });
    // A figure beside its place's name is fixed as that place's reading, a safe fix the core applies to what it draws.
    expect(out.valid[0].note).toBe("Albania, 100.0 %");
  });
  it("should print every note in story order in the callout forms", () => {
    const plate = { notes: [{ text: "one" }, { text: "two." }] };
    expect(calloutForms(plate)).toEqual(["one. two.", "one."]);
  });
});

describe("family figures as percentages", () => {
  it("should refuse a count of places stated as a percentage", () => {
    const geo = choropleth();
    const keys = above(geo, 94);
    const e = refusalOf(() => stageGeo({ gestures: [{ do: "filter", marks: keys, note: `${keys.length} % of countries` }], geo, format: "static", claim: LOWCARBON }));
    expect(e.field).toBe("gestures[0].note");
  });
});

describe("the zoom factor", () => {
  it("should refuse a zoom printing a factor the camera does not take", () => {
    const e = refusalOf(() => (runGeo as any).assertZoomFactors([{ do: "zoom", marks: ["ALB"], note: "×8" }], () => 3.1));
    expect(e.fix).toEqual({ set: { index: 0, field: "note", value: "×3.1" } });
  });
  // gx-choropleth scrolly, both students (repair replay 2026-11-22): ALB, MNE, GRC, MKD span more height than the
  // close-up's band, so the camera stood ×1 and the refusal asked to print "×1" — a zoom that shows nothing closer.
  const spread = (g: any) => (g.marks.length > 2 ? 1 : g.marks.length === 2 ? 1.8 : 4);
  it("should refuse the marks of a zoom that magnifies nothing", () => {
    const e = refusalOf(() => (runGeo as any).assertZoomFactors([{ do: "zoom", marks: ["ALB", "MNE", "GRC", "MKD"], note: "×3" }], spread));
    expect(e.field).toBe("gestures[0].marks");
  });
  it("should offer the first marks that the camera does magnify", () => {
    const e = refusalOf(() => (runGeo as any).assertZoomFactors([{ do: "zoom", marks: ["ALB", "MNE", "GRC", "MKD"], note: "×3" }], spread));
    expect(e.fix).toEqual({ set: { index: 0, field: "marks", value: ["ALB", "MNE"] } });
  });
});

describe("tile cartogram", () => {
  const geo = () =>
    createGeo({
      variant: "cartogram-area-distortion-and-tile-cartogram",
      rows: lowCarbon(),
      breaks: [40, 60, 75, 94],
    });
  it("should accept the mean of the places on a pull-back", () => {
    const g = geo();
    const mean =
      g.marks.reduce((s: number, m: any) => s + m.value, 0) / g.marks.length;
    const out = stageGeo({
      gestures: [
        { do: "pull-back", note: `mean by country ${mean.toFixed(1)} %` },
      ],
      geo: g,
      format: "static",
      claim: {
        takeaway: `Counted by country, the low-carbon share is ${mean.toFixed(1)} %`,
      },
    });
    expect(out.valid).toHaveLength(1);
  });
  // gx-cartogram scrolly, Qwen3.5-9B (2026-11-23): "Compté au kilomètre carré, à 44,9 %" on the pull-back was told
  // to write 40,0 — the nearest country — when 44,9 is the whole map's reading weighted by area, the title's own.
  it("should accept the area-weighted mean of the places on a pull-back", () => {
    const g = geo();
    const area = g.marks.reduce((s: number, m: any) => s + m.value * COUNTRY_AREA_KM2[m.key], 0) / g.marks.reduce((s: number, m: any) => s + COUNTRY_AREA_KM2[m.key], 0);
    const out = stageGeo({
      gestures: [{ do: "pull-back", note: `by square kilometre ${area.toFixed(1)} %` }],
      geo: g,
      format: "static",
      claim: { takeaway: `Counted by square kilometre, the low-carbon share is ${area.toFixed(1)} %` },
    });
    expect(out.valid).toHaveLength(1);
  });
  it("should refuse a pull-back mean that the places do not give", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "pull-back", note: "mean by country 50.0 %" }],
        geo: geo(),
        format: "static",
        claim: {
          takeaway: "Counted by country, the low-carbon share is 65.1 %",
        },
      }),
    );
    expect(e.field).toBe("gestures[0].note");
  });
  it("should lay one tile per study row on the designed grid", () => {
    const rows = lowCarbon().filter((r) =>
      gridCodes("cartogram-area-distortion-and-tile-cartogram").includes(r.key),
    );
    expect(
      layoutCells("cartogram-area-distortion-and-tile-cartogram", {
        rows,
        box: { x: 0, y: 0, width: 600, height: 400 },
      }).cells,
    ).toHaveLength(rows.length);
  });
});

// gx-cartogram video (12B, 2026-11-15): forty 81px tiles at 1920x1080; the code at the axis size (78px) and the value
// at the annotation size ("99 %", 88px) spilled onto their neighbours.
describe("tile words in a video", () => {
  // A measure that grows with the size: 0.6 em a character.
  const width = (t: string, r: { fontSize: number }) => t.length * r.fontSize * 0.6;
  const axis = { fontSize: 33, lead: 40, letterSpacing: 0 };
  it("should shrink the tile register until the widest word fits the narrowest tile", () => {
    const r = tileRegister(axis, { sizes: [81, 90], words: ["MDA", "99 %"], floor: 20, width });
    expect(width("99 %", r)).toBeLessThanOrEqual(81 * 0.86);
  });
  it("should keep the axis size when every word fits", () => {
    expect(tileRegister(axis, { sizes: [200], words: ["MDA"], floor: 20, width }).fontSize).toBe(33);
  });
  it("should never go under the type floor", () => {
    expect(tileRegister(axis, { sizes: [20], words: ["MDA"], floor: 30, width }).fontSize).toBe(30);
  });
});

describe("hex cartogram", () => {
  const geo = () =>
    createGeo({
      variant: "hex-grid-spatial-binning-and-hex-cartogram",
      rows: protection(),
      breaks: [5, 12, 18, 25],
    });
  it("should give the accent to the place the takeaway names as a whole word", () => {
    const g = geo();
    const { staged } = stageGeo({
      gestures: [{ do: "compare", marks: ["CZE", "DEU"] }],
      geo: g,
      format: "static",
      claim: {
        takeaway: "Per habitant, Czechia hosts 36.1 per 1,000 habitants",
        subject: "Czechia",
      },
      stage: (v: any) => composeGeoStatic({ valid: v, geo: g }),
    });
    expect(staged.accent).toBe("CZE");
  });
  it("should ring the compared place in ink beside the accented subject", () => {
    const g = geo();
    const { staged } = stageGeo({
      gestures: [
        {
          do: "compare",
          marks: ["CZE", "DEU"],
          note: "Germany: 14.8 per 1,000",
        },
      ],
      geo: g,
      format: "static",
      claim: HEX,
      stage: (v: any) => composeGeoStatic({ valid: v, geo: g }),
    });
    expect(staged.rings).toEqual(["DEU"]);
  });
  it("should refuse a compare of three places with the first two as the fix", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "compare", marks: ["CZE", "DEU", "POL"] }],
        geo: geo(),
        format: "static",
        claim: HEX,
      }),
    );
    expect(e.fix).toEqual({
      set: { index: 0, field: "marks", value: ["Czechia", "Germany"] },
    });
  });
});

describe("dot density", () => {
  const geo = () => createGeo({ variant: "dot-density", rows: stations() });
  it("should accept the whole count of dots in a filter's note", () => {
    const g = geo();
    const total = g.marks.reduce((s: number, m: any) => s + m.value, 0);
    const out = stageGeo({
      gestures: [
        {
          do: "filter",
          marks: ["Nuclear"],
          note: `72 nuclear sites of ${total} stations`,
        },
      ],
      geo: g,
      format: "static",
      claim: DOTS,
    });
    expect(out.valid).toHaveLength(1);
  });
  it("should refuse a reference on a dot map", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [{ do: "reference", value: 72 }],
        geo: geo(),
        format: "static",
        claim: DOTS,
      }),
    );
    expect(e.fix).toEqual({ remove: 0 });
  });
});

describe("the web scheduler", () => {
  const geo = choropleth();
  const keys = above(geo, 94);
  const { valid } = stageGeo({
    gestures: [
      { do: "name", mark: "ALB" },
      { do: "filter", marks: keys },
      { do: "compare", marks: ["ALB", "NOR"] },
    ],
    geo,
    format: "web",
    claim: LOWCARBON,
  });
  const web = scheduleGeoWeb({
    valid,
    geo,
    format: (v: number) => `${Math.round(v)} %`,
  });
  it("should make one control per non-resting gesture", () => {
    expect(web.controls.map((c: any) => c.atom)).toEqual([
      "filter-to-a-subset",
      "toggle-a-comparison",
    ]);
  });
  it("should give every control a picture distinct from the resting one", () => {
    expect(
      web.controls.every((c: any) => !geo.equal(c.state, web.resting)),
    ).toBe(true);
  });
  it("should refuse a page where every gesture rests", () => {
    const only = stageGeo({
      gestures: [{ do: "name", mark: "ALB" }],
      geo,
      format: "static",
      claim: LOWCARBON,
    }).valid;
    expect(() => scheduleGeoWeb({ valid: only, geo })).toThrow(
      "at least one gesture",
    );
  });
});

describe("the video scheduler", () => {
  const geo = choropleth();
  const keys = above(geo, 94);
  const { valid } = stageGeo({
    gestures: [
      { do: "reveal" },
      { do: "filter", marks: keys },
      { do: "pull-back" },
    ],
    geo,
    format: "video",
    claim: LOWCARBON,
  });
  const { events } = scheduleGeoVideo({ valid, geo });
  it("should fill the six events", () => {
    expect(events.map((e: any) => e.event)).toEqual([
      "establish",
      "reference",
      "reveal",
      "subject",
      "conclusion",
      "hold",
    ]);
  });
  it("should climb the classes over the reveal", () => {
    expect([events[1].flat.classes, events[2].flat.classes]).toEqual([0, 6]);
  });
  it("should wash the others in the subject event and lift it in the conclusion", () => {
    expect([events[3].flat["b:DEU"], events[4].flat["b:DEU"]]).toEqual([1, 0]);
  });
  it("should interpolate linearly between two events", () => {
    expect(geoFrameState(events, 2, 0.5).classes).toBe(3);
  });
  it("should refuse a zoom in the conclusion naming pull-back", () => {
    const e = refusalOf(() =>
      stageGeo({
        gestures: [
          { do: "reveal" },
          { do: "name", mark: "ALB" },
          { do: "zoom", marks: ["ALB"], note: "×8" },
        ],
        geo,
        format: "video",
        claim: LOWCARBON,
      }),
    );
    expect(e.fix).toEqual({ set: { index: 2, value: { do: "pull-back" } } });
  });
});

describe("the scrolly scheduler", () => {
  const geo = choropleth();
  const keys = above(geo, 94);
  const claim = { ...LOWCARBON, facts: {} };
  const stage = (gestures: any[]) =>
    stageGeo({ gestures, geo, format: "scrolly", claim }).valid;
  // sealed5-cc-oceanie (Qwen3.5-9B, Osaurus, 2026-11-30): the reveal came last, so the five cards before it, each
  // naming a place's value, stood on a map with no class colour — Australia's 100 % a blank cell under the accent ring.
  it("should bring a late reveal in before the first gesture that reads a place's class", () => {
    const valid = stage([
      { do: "filter", marks: keys, card: ["Seven countries."] },
      { do: "name", mark: "ALB", card: ["Albania."] },
      { do: "reveal", card: ["Every class."] },
    ]);
    expect(valid.map((g: any) => g.do)).toEqual(["filter", "reveal", "name"]);
  });
  it("should give one card per gesture and a closing card", () => {
    const { cards } = scheduleGeoScrolly({
      valid: stage([
        { do: "filter", marks: keys, card: ["Seven countries."] },
        { do: "name", mark: "ALB", card: ["Albania."] },
      ]),
      geo,
      claim,
    });
    expect(cards.map((c: any) => c.id)).toEqual([
      "g0-filter",
      "g1-name",
      "limits",
    ]);
  });
  it("should refuse a card stating a number its gesture does not draw", () => {
    const e = refusalOf(() =>
      scheduleGeoScrolly({
        valid: stage([{ do: "name", mark: "ALB", card: ["Albania, 61 %."] }]),
        geo,
        claim,
      }),
    );
    expect(e.field).toBe("gestures[0].card");
  });
  // gx-dot-density scrolly (Qwen3.5-9B, mvq82): a card stated the nuclear share of capacity, 34,4 %, which no dot
  // draws; the gesture had no note, so the refusal's value that works was empty and the model moved the figure
  // from card to card.
  it("should offer the card without the sentence holding a figure no gesture draws", () => {
    const e = refusalOf(() =>
      scheduleGeoScrolly({
        valid: stage([{ do: "name", mark: "ALB", card: ["Albania stands out. It holds 61 % of the power."] }]),
        geo,
        claim,
      }),
    );
    expect(e.fix.set.value).toEqual(["Albania stands out."]);
  });
  it("should offer the place's name when every sentence holds that figure", () => {
    const e = refusalOf(() =>
      scheduleGeoScrolly({ valid: stage([{ do: "name", mark: "ALB", card: ["Albania, 61 %."] }]), geo, claim }),
    );
    expect(e.fix.set.value).toEqual([geo.nameOf("ALB")]);
  });
  // gx-dot-density scrolly (Qwen3.5-9B, mvq83): a highlight after a filter on the same fuel changed the family's state
  // (a ring) but not the flat state the scaffold interpolates, so the scaffold refused "card 3 changes nothing" with no
  // value that works, and the model read beat.mjs over and over. The scheduler compares what the scroll moves.
  it("should drop a card whose flat state is the card before's, as the scaffold would refuse it", () => {
    const dots = createGeo({ variant: "dot-density", rows: stations() });
    const e = refusalOf(() =>
      scheduleGeoScrolly({
        valid: stageGeo({
          gestures: [
            { do: "reveal", marks: ["Nuclear"], card: ["Every dot is a station."] },
            { do: "filter", marks: ["Nuclear"], note: "72 nuclear sites", card: ["Only the nuclear sites."] },
            { do: "highlight", mark: "Nuclear", note: "72 reactors", card: ["The nuclear sites, ringed."] },
            { do: "pull-back", card: ["Back to all of them."] },
          ],
          geo: dots,
          format: "scrolly",
          claim: { takeaway: "Nuclear holds a third of the power", subject: "Nuclear", facts: {} },
        }).valid,
        geo: dots,
        claim: { takeaway: "Nuclear holds a third of the power", subject: "Nuclear", facts: {} },
      }),
    );
    // Its words go into the card before (a fold), then it goes.
    expect([e.fix.at(-1), e.fix[0].set.index]).toEqual([{ remove: 2 }, 1]);
  });
  it("should lift the filter's wash on the closing card", () => {
    const { states } = scheduleGeoScrolly({
      valid: stage([{ do: "filter", marks: keys, card: ["Seven."] }, { do: "name", mark: "ALB", card: ["Albania."] }]),
      geo,
      claim,
    });
    expect([states[0]["b:DEU"], states[2]["b:DEU"]]).toEqual([1, 0]);
  });
  it("should paint a washed cell with its washed fill", () => {
    const attrs: Record<string, string> = {
      "data-geo-key": "DEU",
      "data-geo-class": "2",
      "data-fill": "#000000",
      "data-back": "#ffffff",
    };
    const path = {
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
    };
    const cell = {
      getAttribute: (k: string) => attrs[k] ?? null,
      querySelector: (sel: string) => (sel === "path" ? path : null),
    };
    const svg = {
      querySelectorAll: (sel: string) =>
        sel === "[data-geo-key]" ? [cell] : [],
      setAttribute() {},
    };
    const root: any = { querySelector: () => svg };
    applyGeoAreaState(root, { classes: 6, "b:DEU": 1 }, { resized: true });
    expect(path.attrs.fill).toBe("#ffffff");
  });
});

// stress-t web map (Osaurus, 2026-11-11): told only to "fix the code", the 12B keyed rows by country name three times.
describe("choropleth rows keyed by name", () => {
  const shapes = JSON.parse(readFileSync(join(import.meta.dirname, "..", "craft", "_shared", "shapes.geojson"), "utf8"));
  const rows = [{ key: "Holland", name: "Holland", value: 56.9 }, { key: "Belgiumm", name: "Belgiumm", value: 54.2 }];
  const box = { x: 0, y: 0, w: 800, h: 600 };
  it("should give the code each name takes, flagging the misspelling", () => {
    expect(() => layoutCells("choropleth", { rows, shapes, box })).toThrow(/"Holland" → "NLD", "Belgiumm" → "BEL" \(closest: belgium — a misspelling/);
  });
});

// stress-t on Osaurus (2026-11-12): Macedonia, the title's lowest, was highlighted beside the subject, ringed, and
// left without its name or value.
describe("a highlight beside the subject", () => {
  it("should name the place it rings", () => {
    const geo = choropleth();
    const state = geo.apply(geo.rest(), { do: "highlight", marks: ["DEU"], subject: "FRA" });
    expect(state.named).toContain("DEU");
  });
});

// gx-cartogram, both students (2026-11-22): the takeaway "compté au kilomètre carré, à 44,9 %" is the shares weighted by
// each country's land area — a reading of the drawn places, refused as if nothing held it.
describe("the territory-weighted reading", () => {
  it("should weight each place's value by its land area", () => {
    const m = (runGeo as any).areaWeightedMean([{ key: "FRA", value: 90 }, { key: "LUX", value: 10 }]);
    expect(Math.round(m * 10) / 10).toBe(89.6); // (90 × 545 728 + 10 × 2 611) / 548 339, not the plain mean 50
  });

  it("should give none when a place has no known area", () => {
    expect((runGeo as any).areaWeightedMean([{ key: "FRA", value: 90 }, { key: "XXX", value: 10 }])).toBeNull();
  });
});

// gx-cartogram scrolly, Qwen3.5-9B live replay (2026-11-23): a pull-back after a name left the map as it stood, and its
// card held the takeaway's second figure ("au kilomètre carré, à 44,9 %"). The refusal's only fix dropped the gesture,
// card and all; the words go into the card before.
describe("a scrolly card whose map does not change", () => {
  const geo = choropleth();
  const claim = { ...LOWCARBON, facts: {} };
  const gestures = [
    { do: "name", mark: "ALB", card: ["Albania."] },
    { do: "pull-back", card: ["Counted by area, it falls."] },
  ];
  const e = refusalOf(() => scheduleGeoScrolly({ valid: stageGeo({ gestures, geo, format: "scrolly", claim }).valid, geo, claim }));

  it("should fold its words into the card before", () => {
    expect((applyFix(gestures, e.fix) as any[]).map((g) => g.card[0])).toEqual(["Albania. Counted by area, it falls."]);
  });
});

// gx-cartogram scrolly, Gemma 12B replay (2026-11-23): the card before already ended on the pull-back's sentence, and
// the fold printed it twice ("… 44,9 %. Si l'on compte … 44,9 %.").
describe("a fold whose words the card before already says", () => {
  const geo = choropleth();
  const claim = { ...LOWCARBON, facts: {} };
  const gestures = [
    { do: "name", mark: "ALB", card: ["Albania. Counted by area, it falls."] },
    { do: "pull-back", card: ["Counted by area, it falls."] },
  ];
  const e = refusalOf(() => scheduleGeoScrolly({ valid: stageGeo({ gestures, geo, format: "scrolly", claim }).valid, geo, claim }));

  it("should not repeat the sentences the card before already holds", () => {
    expect((applyFix(gestures, e.fix) as any[]).map((g) => g.card[0])).toEqual(["Albania. Counted by area, it falls."]);
  });

  // Gemma 12B, full replay (2026-11-23): the fix then said "set the card to what it already is, then drop gestures[3]",
  // and the student made no-op edits until its turns ran out. Nothing is lost by the drop: the harness makes it.
  it("should be a safe refusal whose fix is the drop alone", () => {
    expect([e.safe, e.fix]).toEqual([true, { remove: 1 }]);
  });

  it("should have the staging apply a safe refusal outside repair mode", () => {
    let calls = 0;
    const staged = stageGeo({
      gestures,
      geo,
      format: "scrolly",
      claim,
      stage: (valid: any) => {
        calls += 1;
        if (valid.length > 1) throw new GestureRefusal("gestures[1]", "nothing new", { remove: 1 }, { safe: true });
        return valid;
      },
    });
    expect(staged.gestures.map((g: any) => g.do)).toEqual(["name"]);
  });
});

// gx-cartogram scrolly, Qwen3.5-9B replay 3 (2026-11-23): repaired, but the filter's card was the highlight's card
// word for word — the reader scrolls and reads the same paragraph twice.
describe("a scrolly card that repeats an earlier card", () => {
  const geo = choropleth();
  const claim = { takeaway: "Russia, the largest territory, weighs one tile like Norway", subject: "Russia", facts: {} };
  const same = "Russia is the largest territory.";
  const gestures = [
    { do: "name", mark: "RUS", card: [same] },
    { do: "compare", marks: ["RUS", "NOR"], card: ["Norway weighs the same tile."] },
    { do: "filter", marks: ["RUS"], note: "Russia alone", card: [same] },
  ];
  const e = refusalOf(() => scheduleGeoScrolly({ valid: stageGeo({ gestures, geo, format: "scrolly", claim }).valid, geo, claim }));

  it("should be refused with its own note as the card", () => {
    expect(e?.fix?.set).toEqual({ index: 2, field: "card", value: ["Russia alone"] });
  });
});

// Same replay, repair mode: after the fold the staging gave 2 cards, and the "add a gesture" fix filtered on the
// first row (Albania) though the subject named Russia ("la Russie"); the takeaway guard then dropped it, and the loop
// went round until it gave up.
describe("the third card a short scrolly is given", () => {
  const geo = choropleth();
  const claim = { takeaway: "La Norvège est presque toute bas-carbone", subject: "la Norvège", facts: {} };
  // A highlight on every place makes the first row (Albania) the accent.
  const gestures = [
    { do: "highlight", marks: geo.marks.map((m: any) => m.key), card: ["Every country, once."] },
    { do: "name", mark: "NOR", card: ["Norway."] },
  ];
  const e = refusalOf(() => scheduleGeoScrolly({ valid: stageGeo({ gestures, geo, format: "scrolly", claim }).valid, geo, claim }));

  it("should act on the place the subject names", () => {
    expect(e.fix.add.gesture.marks).toEqual([geo.nameOf("NOR")]);
  });
});

// Same replay: a highlight on every drawn place (the mean card) made its first row, Albania, the accent: Albania was
// ringed on every later card, and the camera pulled out ×2.4 to keep Russia and Albania clear of the prose card.
describe("a highlight on every place", () => {
  const geo = choropleth();
  const all = { do: "highlight", marks: geo.marks.filter((m: any) => m.value !== null).map((m: any) => m.name) };

  it("should give the map no accent", () => {
    expect(staticGeo.accentKey(geo, [all])).toBeNull();
  });
  it("should set no place apart on the map", () => {
    const s = geo.apply(geo.rest(), { ...all, note: "Mean by country: 65.1 %" });
    expect([s.accent, s.rings, s.named, s.notes.map((n: any) => n.key ?? null)]).toEqual([null, [], [], [null]]);
  });
  it("should keep the accent of a highlight on some places", () => {
    expect(staticGeo.accentKey(geo, [{ do: "highlight", marks: [geo.nameOf("NOR"), geo.nameOf("ALB")] }])).toBe("NOR");
  });
});

// sealed2-fr-europe-lowest (12B, 2026-11-24): a filter "Other countries." kept every European country but the three
// the beat then named, and the map faded Ukraine, Malta and Montenegro under their own labels. A place a state names
// is a place the claim is about: it keeps its ink whatever the filter lists.
describe("a filter and the places a state names", () => {
  const geo = choropleth();
  const [a, b, c] = geo.marks.map((m: any) => m.key);
  it("should keep a place named after the filter", () => {
    const s = geo.fold([{ do: "filter", marks: [a, b] }, { do: "name", marks: [c] }]).at(-1);
    expect(s.kept).toContain(c);
  });
  it("should keep a place named before the filter", () => {
    const s = geo.fold([{ do: "name", marks: [c] }, { do: "filter", marks: [a, b] }]).at(-1);
    expect(s.kept).toContain(c);
  });
});

// sealed2-fr-europe-lowest (12B, 2026-11-24): subject "Ukraine and Malta, the two lowest" gave Andorra the accent,
// its code AND read as the word "and"; the map ringed Ukraine and Malta and accented a place the story never names.
describe("the subject answer and place codes", () => {
  const rows = [
    { key: "AND", name: "Andorra", value: 1.082 },
    { key: "MLT", name: "Malta", value: 1.098 },
    { key: "MNE", name: "Montenegro", value: 1.803 },
    { key: "UKR", name: "Ukraine", value: 0.977 },
  ];
  const claim = {
    takeaway: "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.",
    subject: "Ukraine and Malta, the two lowest",
  };
  it("should accent the takeaway's first place, not a place whose code is an English word", () => {
    const geo = createGeo({ variant: "choropleth", rows, breaks: [1.2, 1.5, 1.8] });
    const { valid } = stageGeo({ gestures: [{ do: "name", mark: "Malta" }], geo, format: "static", claim });
    expect(composeGeoStatic({ valid, geo }).accent).toBe("UKR");
  });
});

// sealed2-fr-europe-lowest run 14 (Qwen3.5-9B, Osaurus, 2026-11-25): rows named by their codes left the takeaway's
// "Ukraine" unmatched, so the highlight on UKR was what set the accent; it was then judged to leave the plate as it
// was, the repair dropped it, and the accent fell to Malta, the place of the first gesture left.
describe("a highlight that is the accent's only source", () => {
  const rows = [
    { key: "UKR", name: "UKR", value: 0.977 },
    { key: "MLT", name: "MLT", value: 1.098 },
    { key: "ESP", name: "ESP", value: 1.12 },
    { key: "FRA", name: "FRA", value: 1.6 },
  ];
  const claim = {
    takeaway: "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.",
    subject: "Ukraine and Malta, the two lowest",
  };
  const gestures = [
    { do: "highlight", mark: "UKR" },
    { do: "name", mark: "MLT", value: 1.1 },
  ];
  const staged = () => {
    const geo = createGeo({ variant: "choropleth", rows, breaks: [1.0, 1.2, 1.5] });
    return stageGeo({ gestures, geo, format: "static", claim, stage: (v: any) => composeGeoStatic({ valid: v, geo }) }).staged;
  };
  it("should not refuse the highlight", () => {
    expect(staged).not.toThrow();
  });
  it("should give the highlighted place the accent", () => {
    expect(staged().accent).toBe("UKR");
  });
});

// sealed2-fr-europe-lowest run 14 (Qwen3.5-9B, Osaurus, 2026-11-25): "the lowest fertility rate in Europe" drawn with a
// filter on Ukraine and Malta: every other country stepped back to one pale tone, and the class scale that shows them
// all higher — the takeaway's evidence — was gone from the still.
describe("a filter on a still whose takeaway ranks its places against all the others", () => {
  const rows = [
    { key: "UKR", name: "Ukraine", value: 0.977 },
    { key: "MLT", name: "Malta", value: 1.098 },
    { key: "ESP", name: "Spain", value: 1.12 },
    { key: "FRA", name: "France", value: 1.6 },
  ];
  const gestures = [{ do: "filter", marks: ["Ukraine", "Malta"], note: "Ukraine and Malta: the two lowest fertility rates in Europe" }];
  const ranked = { takeaway: "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10." };
  const stage = (claim: any, format = "static") => {
    const geo = createGeo({ variant: "choropleth", rows, breaks: [1.0, 1.2, 1.5] });
    return () => stageGeo({ gestures, geo, format, claim, stage: (v: any) => (format === "static" ? composeGeoStatic({ valid: v, geo }) : v) });
  };
  it("should refuse the filter, naming it", () => {
    expect(stage(ranked)).toThrow(/gestures\[0\]: filter/);
  });
  it("should keep a filter under a takeaway that ranks nothing", () => {
    expect(stage({ takeaway: "Ukraine and Malta had fertility rates near 1 child per woman in 2023." })).not.toThrow();
  });
  it("should keep a filter on the web, where the reader can bring the others back", () => {
    expect(stage(ranked, "web")).not.toThrow();
  });
});

// sealed2-fr-europe-lowest run 11 (Qwen3.5-9B, Osaurus, 2026-11-25): a reference had to be a class limit, so the beat
// set breaks [0.98, 1.10], the values of the two places it named; 61 of 63 places shared one class and the map compared
// nothing.
describe("breaks that leave every place but the named ones in one class", () => {
  const europe = [
    { key: "UKR", name: "Ukraine", value: 0.977 },
    { key: "MLT", name: "Malta", value: 1.098 },
    ...Array.from({ length: 30 }, (_, i) => ({ key: `X${i}`, name: `Place ${i}`, value: 1.15 + i * 0.02 })),
  ];
  const refusal = (breaks: number[]) => {
    try {
      createGeo({ variant: "choropleth", rows: europe, breaks });
    } catch (e) {
      return (e as Error).message;
    }
    return "";
  };
  it("should refuse them, saying how many places share one class", () => {
    expect(refusal([0.98, 1.1])).toContain("30 of 32 places share one class");
  });
  it("should give round breaks over the values as the value that works", () => {
    expect(refusal([0.98, 1.1])).toContain(`breaks: [${family.roundBreaks(europe.map((r) => r.value)).join(", ")}]`);
  });
  it("should accept breaks that spread the places", () => {
    expect(refusal(family.roundBreaks(europe.map((r) => r.value)))).toBe("");
  });
  it("should not refuse the round breaks it draws when none are given, however skewed the values", () => {
    const skewed = [...europe.slice(2).map((r) => ({ ...r, value: 1 + r.value / 100 })), { key: "A", name: "A", value: 9 }, { key: "B", name: "B", value: 10 }];
    expect(() => createGeo({ variant: "choropleth", rows: skewed })).not.toThrow();
  });
  it("should accept one threshold that splits the places in two", () => {
    expect(refusal([1.5])).toBe("");
  });
  // Run 12 (same story and student): breaks [0.7, 0.98, 1.1, 6.1] around the named places plus two limits outside
  // every value: 57 of 61 places in one class, two classes empty, and the guard above (all but two) let it through.
  const crowded = [...europe, { key: "VAT", name: "Vatican", value: 1.0 }, { key: "AND", name: "Andorra", value: 1.082 }];
  const crowdedRefusal = (breaks: number[]) => {
    try {
      createGeo({ variant: "choropleth", rows: crowded, breaks });
    } catch (e) {
      return (e as Error).message;
    }
    return "";
  };
  it("should refuse breaks that leave most places in one class when round breaks spread them", () => {
    expect(crowdedRefusal([0.7, 0.98, 1.1, 6.1])).toContain("30 of 34 places share one class");
  });
  it("should not refuse breaks that crowd one class when round breaks crowd it as much", () => {
    const skewed = [...europe.slice(2).map((r) => ({ ...r, value: 1 + r.value / 100 })), { key: "A", name: "A", value: 9 }, { key: "B", name: "B", value: 10 }];
    expect(() => createGeo({ variant: "choropleth", rows: skewed, breaks: [5] })).not.toThrow();
  });
});

describe("a reference at a place's own value", () => {
  it("should be told to name the place, not to move the class limits", () => {
    const geo = createGeo({ variant: "choropleth", rows: [
      { key: "UKR", name: "Ukraine", value: 0.977 },
      { key: "MLT", name: "Malta", value: 1.098 },
      { key: "FRA", name: "France", value: 1.66 },
    ], breaks: [1.2, 1.5] });
    let message = "";
    try {
      stageGeo({ gestures: [{ do: "reference", mark: "UKR", value: 0.98, note: "Floor at 0.98" }], geo, format: "static", claim: { takeaway: "Ukraine had the lowest rate, 0.98.", subject: "Ukraine" } });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/0\.98 is Ukraine's own value[^]*highlight or name/);
  });
});
