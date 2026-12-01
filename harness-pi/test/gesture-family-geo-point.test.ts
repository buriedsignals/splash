import { describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  GestureRefusal,
  applyFix,
  validateGestures,
} from "../craft/_shared/gesture-core.mjs";
import {
  createGeoPoint,
  pointMarks,
  setGestureNotesDrawn,
  setNotesDrawn,
  stageGeoPoint,
} from "../craft/_shared/gesture-geo-point-family.mjs";
import { composeGeoPointStatic } from "../craft/_shared/gesture-geo-point-static.mjs";
import {
  controlLegend,
  controlWords,
  scheduleGeoPointWeb,
  sideLayoutCss,
  sizeKeyCorner,
  wordAnchor,
} from "../craft/_shared/gesture-geo-point-web.mjs";

import {
  cameraAt,
  scheduleGeoPointVideo,
  wordsAt,
} from "../craft/_shared/gesture-geo-point-video.mjs";
import {
  flatStates,
  scheduleGeoPointScrolly,
} from "../craft/_shared/gesture-geo-point-scrolly.mjs";
// @ts-ignore — a .tsx helper read as data (boxOf)
import { boxOf } from "../craft/_shared/GestureGeoPointMap.tsx";
import {
  placeGeoNotes,
  visibleBox,
} from "../craft/_shared/GestureGeoPointNotes.tsx";
// @ts-ignore — the kit's own field (Node: reads shapes.geojson)
// At render time the driver copies craft/_shared beside the kit, so field.mjs imports ./geo-frame.mjs from its own folder.
const FIELD_AT = mkdtempSync(join(tmpdir(), "geo-point-field-"));
cpSync(join(import.meta.dir, "..", "craft", "static", "contour-isoline.gestures", "field.mjs"), join(FIELD_AT, "field.mjs"));
cpSync(join(import.meta.dir, "..", "craft", "_shared", "geo-frame.mjs"), join(FIELD_AT, "geo-frame.mjs"));
const { measureSeaDistance } = await import(join(FIELD_AT, "field.mjs"));

const PROOF = join(import.meta.dir, "..", "..", "proof");
const csv = (path: string) => {
  const [head, ...lines] = readFileSync(path, "utf8").trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((l) =>
    Object.fromEntries(l.split(",").map((v, i) => [cols[i], v])),
  );
};
const refusal = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
  throw new Error("expected a GestureRefusal");
};

// ── the four proofs' marks ──────────────────────────────────────────────────────────────────────

const stations = csv(
  join(PROOF, "static-proportional-symbol-europe-capacity", "stations.csv"),
).map((r) => ({
  value: Number(r.capacity_mw),
  lon: Number(r.lon),
  lat: Number(r.lat),
  group: r.fuel,
  place: r.country,
}));
const SYMBOL = pointMarks("symbol", stations);
const nuclearSites = SYMBOL.filter((m: any) => m.series === "Nuclear");
const SYMBOL_CLAIM = {
  takeaway:
    "A hundredth of the sites carries over a third of Europe's low-carbon capacity",
  entity: nuclearSites.map((m: any) => m.name).join(" "),
  facts: {},
};

const flows = csv(
  join(PROOF, "static-flow-map-ukraine-protection", "data.csv"),
);
const FLOW = pointMarks(
  "flow",
  flows.map((r) => ({ key: r.code, name: r.entity, value: Number(r.people) })),
);
const FLOW_CLAIM = {
  takeaway:
    "4.5 million Ukrainians under temporary protection — Germany and Poland host half of them",
  entity: "Germany",
  versus: "Poland",
  facts: {},
};
const DEU = 1250825;
const POL = 958885;

const places = csv(join(PROOF, "static-locator-zaporizhzhia", "places.csv"));
const LOCATOR = pointMarks("locator", [
  { name: "Zaporizhzhia", lon: 34.5863, lat: 47.5119, subject: true },
  ...places.map((p) => ({
    name: p.name,
    lon: Number(p.lon),
    lat: Number(p.lat),
  })),
]);
const LOCATOR_CLAIM = {
  takeaway: "Europe's largest low-carbon power station is in Ukraine",
  entity: "Zaporizhzhia",
  facts: { Zaporizhzhia: [6000, 34.5863, 47.5119] },
};

const KIT = join(
  import.meta.dir,
  "..",
  "craft",
  "static",
  "contour-isoline.gestures",
);
const study = csv(
  join(PROOF, "static-contour-europe-distance", "countries.csv"),
)
  .map((r) => r.code)
  .filter((c) => c !== "RUS");
// The run copies craft/_shared over the kit: the field is measured on the world file a beat reads.
const FIELD = measureSeaDistance(join(KIT, "..", "..", "_shared"), { study });
const km = (v: number) => `${Math.round(v)} km`;
const CONTOUR = pointMarks("contour", {
  levels: FIELD.levels.map((l: number) => ({ name: km(l), value: l })),
  summit: { name: km(FIELD.deepest), value: FIELD.deepest, lon: 27, lat: 53 },
});
const CONTOUR_CLAIM = {
  takeaway:
    "Half of Europe is less than 132 km from the sea, and no point is more than 682 km",
  facts: {},
};

const stage = (
  variant: string,
  marks: any[],
  claim: any,
  format: string,
  gestures: any[],
  schedule: any,
  adapter = {},
) =>
  stageGeoPoint({ variant, gestures, marks, claim, format, adapter, schedule });
const statics = (valid: any, adapter: any) =>
  composeGeoPointStatic({ gestures: valid, adapter });

// ── proportional symbol ─────────────────────────────────────────────────────────────────────────

describe("proportional symbol gestures", () => {
  it("should put every nuclear circle in the accent when the group is highlighted", () => {
    const { scheduled } = stage(
      "symbol",
      SYMBOL,
      SYMBOL_CLAIM,
      "static",
      [
        {
          do: "highlight",
          mark: "Nuclear",
          note: `${nuclearSites.length} nuclear sites`,
        },
        { do: "name", mark: "site 1" },
      ],
      statics,
    );
    expect(scheduled.accent.length).toBe(nuclearSites.length);
  });

  it("should accept a highlight note stating the group's count and refuse one stating a false count", () => {
    const ok = () =>
      stage(
        "symbol",
        SYMBOL,
        SYMBOL_CLAIM,
        "static",
        [
          {
            do: "highlight",
            mark: "Nuclear",
            note: `${nuclearSites.length} nuclear sites`,
          },
        ],
        statics,
      );
    expect(ok).not.toThrow();
    const error = refusal(() =>
      stage(
        "symbol",
        SYMBOL,
        SYMBOL_CLAIM,
        "static",
        [
          {
            do: "highlight",
            mark: "Nuclear",
            note: `${nuclearSites.length + 9} nuclear sites`,
          },
        ],
        statics,
      ),
    );
    expect(error.field).toBe("gestures[0].note");
  });

  // gx-proportional-symbol static (Qwen3.5-9B, 2026-11-13): "880 sites nucléaires" over 72 — 880 MW is one Slovak
  // plant's capacity, a member's value the core accepted as a figure the group draws.
  it("should refuse a group note whose figure is one member's value and offer the group's count", () => {
    const values = nuclearSites.map((m: any) => m.value);
    const inner = values.find(
      (v: number) =>
        Number.isInteger(v) &&
        v !== Math.max(...values) &&
        v !== Math.min(...values) &&
        v !== nuclearSites.length,
    );
    const error = refusal(() =>
      stage(
        "symbol",
        SYMBOL,
        SYMBOL_CLAIM,
        "static",
        [{ do: "highlight", mark: "Nuclear", note: `${inner} nuclear sites` }],
        statics,
      ),
    );
    expect(error.fix?.set?.value).toBe(`${nuclearSites.length} nuclear sites`);
  });

  // gx-proportional-symbol static (12B, 2026-11-13): "8900 sites nucléaires" (every site) was offered the nearest
  // drawn value, the largest plant's 6000 MW, as "6000 sites nucléaires"; the 12B wrote it and looped three passes.
  it("should offer the group's count for a highlight note stating a count the group does not hold", () => {
    const error = refusal(() =>
      stage(
        "symbol",
        SYMBOL,
        SYMBOL_CLAIM,
        "static",
        [
          {
            do: "highlight",
            mark: "Nuclear",
            note: `${SYMBOL.length} nuclear sites`,
          },
        ],
        statics,
      ),
    );
    expect(error.fix?.set?.value).toBe(`${nuclearSites.length} nuclear sites`);
  });

  it("should accept a highlight note stating the group's total in a larger unit", () => {
    const total = nuclearSites.reduce((t: number, m: any) => t + m.value, 0);
    const gw = () =>
      stage(
        "symbol",
        SYMBOL,
        SYMBOL_CLAIM,
        "static",
        [
          {
            do: "highlight",
            mark: "Nuclear",
            note: `${Math.round(total / 1000)} GW`,
          },
        ],
        statics,
      );
    expect(gw).not.toThrow();
  });

  it("should give the web page a resting state and a filter control that differ", () => {
    const { scheduled } = stage(
      "symbol",
      SYMBOL,
      SYMBOL_CLAIM,
      "web",
      [
        { do: "highlight", mark: "Nuclear" },
        { do: "filter", mark: "Nuclear" },
      ],
      (v: any, a: any) => scheduleGeoPointWeb({ gestures: v, adapter: a }),
    );
    expect(scheduled.controls[0].state.kept?.length).toBe(nuclearSites.length);
    expect(scheduled.resting.kept).toBeNull();
  });

  it("should refuse spending the accent on two groups (no-spend-accent-country)", () => {
    const adapter = createGeoPoint({ variant: "symbol", marks: SYMBOL });
    const hydro = SYMBOL.find((m: any) => m.series === "Hydro")!.name;
    const state = { ...adapter.rest(), accent: [nuclearSites[0].name, hydro] };
    expect(() => adapter.invariants([state])).toThrow(
      /no-spend-accent-country/,
    );
  });

  it("should refuse a filter that keeps every circle", () => {
    const all = SYMBOL.slice(0, 40);
    const adapter = createGeoPoint({ variant: "symbol", marks: all });
    const error = refusal(() =>
      validateGestures({
        gestures: [{ do: "filter", marks: all.map((m: any) => m.name) }],
        rows: all,
        family: "geo",
        format: "web",
        claim: { takeaway: "x", entity: all[0].name, facts: {} },
        hooks: adapter.hooks,
      }),
    );
    expect(error.fix).toEqual({ remove: 0 });
  });
});

// ── flow ────────────────────────────────────────────────────────────────────────────────────────

describe("flow map gestures", () => {
  const compare = (note: string) => [
    { do: "highlight", mark: "Germany" },
    { do: "compare", marks: ["Germany", "Poland"], note },
  ];

  it("should accept a compare stating the true ratio of the two bands", () => {
    expect(() =>
      stage(
        "flow",
        FLOW,
        FLOW_CLAIM,
        "static",
        compare(`${(DEU / POL).toFixed(1)} times Poland`),
        statics,
      ),
    ).not.toThrow();
  });

  it("should refuse a compare stating a false ratio, with a fix that is the true one", () => {
    const list = compare("1.9 times Poland");
    const error = refusal(() =>
      stage("flow", FLOW, FLOW_CLAIM, "static", list, statics),
    );
    expect(() =>
      stage(
        "flow",
        FLOW,
        FLOW_CLAIM,
        "static",
        applyFix(list, error.fix),
        statics,
      ),
    ).not.toThrow();
  });

  it("should ring the compared band and accent the subject", () => {
    const { scheduled } = stage(
      "flow",
      FLOW,
      FLOW_CLAIM,
      "static",
      compare(`${(DEU / POL).toFixed(1)} times Poland`),
      statics,
    );
    expect([scheduled.accent, scheduled.rings]).toEqual([
      ["Germany"],
      ["Poland"],
    ]);
  });

  it("should accept a filter note stating the kept bands' sum (flows add up)", () => {
    const sum = (DEU + POL).toLocaleString("en-US");
    expect(() =>
      stage(
        "flow",
        FLOW,
        FLOW_CLAIM,
        "static",
        [
          {
            do: "filter",
            marks: ["Germany", "Poland"],
            note: `${sum} together`,
          },
        ],
        statics,
      ),
    ).not.toThrow();
  });

  it("should refuse a compare on three bands, keeping the first two", () => {
    const error = refusal(() =>
      stage(
        "flow",
        FLOW,
        FLOW_CLAIM,
        "static",
        [
          {
            do: "compare",
            marks: ["Germany", "Poland", "Czechia"],
            note: "more",
          },
        ],
        statics,
      ),
    );
    expect(error.fix).toEqual({
      set: { index: 0, field: "marks", value: ["Germany", "Poland"] },
    });
  });

  it("should take three video events whose states all differ, ending at the whole camera", () => {
    const { scheduled } = stage(
      "flow",
      FLOW,
      FLOW_CLAIM,
      "video",
      [
        { do: "reveal" },
        { do: "highlight", mark: "Germany" },
        { do: "filter", marks: ["Germany", "Poland"] },
        { do: "pull-back" },
      ].filter((_, i) => i !== 2),
      (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
    );
    expect(scheduled.states.reference.shown).toBe(0);
    expect(scheduled.states.conclusion.camera).toBe("whole");
  });
});

// ── locator ─────────────────────────────────────────────────────────────────────────────────────

describe("locator gestures", () => {
  const adapter = createGeoPoint({
    variant: "locator",
    marks: LOCATOR,
    span: { lon: 4.5, lat: 2.6 },
  });
  const factor = adapter.factorOf(["Zaporizhzhia"])!;
  const zoom = (note: string) => [
    { do: "highlight", mark: "Zaporizhzhia" },
    { do: "zoom", mark: "Zaporizhzhia", note },
    { do: "pull-back" },
  ];

  it("should value each settlement by its distance to the subject, the subject at zero", () => {
    expect([
      LOCATOR[0].value,
      LOCATOR.find((m: any) => m.name === "Kyiv")!.value > 400,
    ]).toEqual([0, true]);
  });

  it("should accept a zoom printing the factor the two cameras give", () => {
    expect(() =>
      stage(
        "locator",
        LOCATOR,
        LOCATOR_CLAIM,
        "video",
        zoom(`×${factor.toFixed(1)}`),
        (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
        { span: { lon: 4.5, lat: 2.6 } },
      ),
    ).not.toThrow();
  });

  it("should refuse a zoom printing a false factor (no-let-camera-magnification), and its fix is accepted", () => {
    const list = zoom(`×${(factor * 3).toFixed(0)}`);
    const run = (l: any[]) =>
      stage(
        "locator",
        LOCATOR,
        LOCATOR_CLAIM,
        "video",
        l,
        (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
        { span: { lon: 4.5, lat: 2.6 } },
      );
    const error = refusal(() => run(list));
    expect(() => run(applyFix(list, error.fix))).not.toThrow();
  });

  it("should refuse a ring on a settlement, offering the subject", () => {
    const error = refusal(() =>
      stage(
        "locator",
        LOCATOR,
        { ...LOCATOR_CLAIM, takeaway: "Kyiv and Zaporizhzhia" },
        "static",
        [{ do: "highlight", mark: "Kyiv" }],
        statics,
      ),
    );
    expect(error.fix).toEqual({
      set: { index: 0, field: "mark", value: "Zaporizhzhia" },
    });
  });

  it("should travel the camera linearly and gate words while it travels", () => {
    const { scheduled } = stage(
      "locator",
      LOCATOR,
      LOCATOR_CLAIM,
      "video",
      zoom(`×${factor.toFixed(1)}`),
      (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
      { span: { lon: 4.5, lat: 2.6 } },
    );
    const mid = cameraAt(scheduled, "subject", 0.2).camZoom;
    expect([
      mid > scheduled.cameras.reveal.camZoom &&
        mid < scheduled.cameras.subject.camZoom,
      wordsAt(scheduled, "subject", 0.2),
      wordsAt(scheduled, "subject", 0.6),
    ]).toEqual([true, false, true]);
  });

  it("should give one scrolly card per gesture and close at the whole camera", () => {
    const { scheduled } = stage(
      "locator",
      LOCATOR,
      LOCATOR_CLAIM,
      "scrolly",
      zoom(`×${factor.toFixed(1)}`).slice(0, 2),
      (v: any, a: any) => scheduleGeoPointScrolly({ gestures: v, adapter: a }),
      { span: { lon: 4.5, lat: 2.6 } },
    );
    expect([
      scheduled.cards.length,
      scheduled.cards[1].state.camera,
      scheduled.closing.state.camera,
    ]).toEqual([2, "closeUp", "whole"]);
  });
});

// ── contour ─────────────────────────────────────────────────────────────────────────────────────

describe("contour gestures", () => {
  const median = Math.round(FIELD.median);
  const reference = (note: string, value = median) => [
    { do: "reference", value, note },
    { do: "name", mark: km(FIELD.deepest) },
  ];

  it("should accept a reference line whose note states the share of land within it", () => {
    expect(() =>
      stage(
        "contour",
        CONTOUR,
        CONTOUR_CLAIM,
        "static",
        reference(
          `${Math.round(FIELD.within(median))} % of the land within ${median} km`,
        ),
        statics,
        { field: FIELD },
      ),
    ).not.toThrow();
  });

  it("should refuse a reference note stating a false share", () => {
    const error = refusal(() =>
      stage(
        "contour",
        CONTOUR,
        CONTOUR_CLAIM,
        "static",
        reference(
          `${Math.round(FIELD.within(median)) + 20} % of the land within ${median} km`,
        ),
        statics,
        { field: FIELD },
      ),
    );
    expect(error.field).toBe("gestures[0].note");
  });

  it("should refuse a reference outside the field, offering its median", () => {
    const error = refusal(() =>
      stage(
        "contour",
        CONTOUR,
        CONTOUR_CLAIM,
        "static",
        reference("beyond", 132 + 900),
        statics,
        { field: FIELD },
      ),
    );
    expect(error.fix).toEqual({
      set: { index: 0, field: "value", value: median },
    });
  });

  it("should refuse a zoom onto a line, offering the summit", () => {
    const error = refusal(() =>
      stage(
        "contour",
        CONTOUR,
        CONTOUR_CLAIM,
        "web",
        [
          { do: "zoom", mark: km(FIELD.levels[0]), note: "×4" },
          { do: "name", mark: km(FIELD.deepest) },
        ],
        (v: any, a: any) => scheduleGeoPointWeb({ gestures: v, adapter: a }),
        { field: FIELD },
      ),
    );
    expect(error.fix).toEqual({
      set: { index: 0, field: "mark", value: km(FIELD.deepest) },
    });
  });

  it("should draw the reference as its own line in the static plate", () => {
    const { scheduled } = stage(
      "contour",
      CONTOUR,
      CONTOUR_CLAIM,
      "static",
      reference(`within ${median} km: half the land`),
      statics,
      { field: FIELD },
    );
    expect(scheduled.lines.map((l: any) => l.value)).toEqual([median]);
  });
});

// ── the static plate and the drive ──────────────────────────────────────────────────────────────

describe("point-map plate and drive", () => {
  it("should refuse a second note on one mark of a still plate, keeping the gesture", () => {
    const error = refusal(() =>
      stage(
        "flow",
        FLOW,
        FLOW_CLAIM,
        "static",
        [
          { do: "highlight", mark: "Germany", note: "the largest" },
          { do: "annotate", mark: "Germany", note: "1,250,825" },
        ],
        statics,
      ),
    );
    expect(error.fix).toEqual({
      set: { index: 1, field: "note", value: undefined },
    });
  });

  it("should give every scrolly card a flat state of finite numbers, each differing from the one before", () => {
    const G = {
      variant: "flow",
      W: 1000,
      H: 760,
      plate: "",
      marks: FLOW.slice(0, 3).map((m: any, i: number) => ({
        name: m.name,
        kind: "band",
        x: 100 * i,
        y: 50,
        d: "",
        w: 2,
        label: m.name,
        detail: m.name,
      })),
      whole: { x: 0, y: 0, w: 1000, h: 760 },
    };
    const pictures = [
      {
        roles: {
          accent: ["Germany"],
          rings: [],
          back: [],
          hidden: [],
          lines: [],
        },
        focus: null,
        factor: null,
      },
      {
        roles: {
          accent: ["Germany"],
          rings: ["Poland"],
          back: [],
          hidden: [],
          lines: [],
        },
        focus: null,
        factor: null,
      },
    ];
    const states = flatStates({ pictures, geometry: G, words: [], boxOf });
    expect([
      states.every((s: any) =>
        Object.values(s).every((v) => Number.isFinite(v)),
      ),
      states[0].g1,
      states[1].g1,
    ]).toEqual([true, 0, 1]);
  });

  it("should schedule the shipped video examples of the three unrendered types without a held event", () => {
    const sym = () =>
      stage(
        "symbol",
        SYMBOL,
        SYMBOL_CLAIM,
        "video",
        [
          { do: "reveal" },
          {
            do: "highlight",
            mark: "Nuclear",
            note: `${nuclearSites.length} nuclear sites`,
          },
          { do: "name", mark: "site 1" },
        ],
        (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
      );
    const flow = () =>
      stage(
        "flow",
        FLOW,
        FLOW_CLAIM,
        "video",
        [
          { do: "reveal" },
          { do: "highlight", mark: "Germany" },
          {
            do: "compare",
            marks: ["Germany", "Poland"],
            note: `${(DEU / POL).toFixed(1)} times Poland`,
          },
        ],
        (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
      );
    const contour = () =>
      stage(
        "contour",
        CONTOUR,
        CONTOUR_CLAIM,
        "video",
        [
          { do: "reveal" },
          {
            do: "reference",
            value: Math.round(FIELD.median),
            note: "within the line: half the land",
          },
          { do: "name", mark: km(FIELD.deepest) },
        ],
        (v: any, a: any) => scheduleGeoPointVideo({ gestures: v, adapter: a }),
        { field: FIELD },
      );
    for (const run of [sym, flow, contour]) expect(run).not.toThrow();
  });
});

describe("point-map repair", () => {
  it("should repair a false compare ratio to the true ratio, never to the pair's count", () => {
    const list = [
      { do: "highlight", mark: "Germany" },
      { do: "compare", marks: ["Germany", "Poland"], note: "1.9 times Poland" },
    ];
    const error = refusal(() =>
      stageGeoPoint({
        variant: "flow",
        gestures: list,
        marks: FLOW,
        claim: FLOW_CLAIM,
        format: "static",
        schedule: statics,
      }),
    );
    expect((error.fix as any).set.value).toBe(
      `${(DEU / POL).toFixed(1)} times Poland`,
    );
  });
});

// gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13): a French page printed "Nuclear" and "72 / 8900".
describe("point-map reader control words", () => {
  it("should refuse a legend that prints the subject's raw data value, naming label", () => {
    expect(() =>
      controlLegend(
        { do: "filter", mark: "Nuclear" },
        "Nuclear",
        { subject: { column: "fuel", equals: "Nuclear" } },
        "fr",
      ),
    ).toThrow(
      /add label: the words for "Nuclear" in the story's language \("fr"\)/,
    );
  });

  it("should print the label it is given", () => {
    expect(
      controlLegend(
        { do: "filter", mark: "Nuclear", label: "Nucléaire" },
        "Nuclear",
        { subject: { equals: "Nuclear" } },
        "fr",
      ),
    ).toBe("Nucléaire");
  });

  it("should group a filter's counts the story's way", () => {
    const words = controlWords(
      { do: "filter", state: { kept: Array(72).fill("a") } },
      { names: Array(8900).fill("x") },
      String,
      (n: string) => n,
      "fr",
    );
    expect(words.chip).toBe("72 / 8\u00a0900");
  });
});

// gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13): "Ukraine 6 000 MW" was written from its circle's centre, over
// the circle, and the page printed a bare "MW" above the map with no circle to read it by.
describe("point-map web furniture", () => {
  const box = { x: 0, y: 0, w: 1000, h: 750 };
  it("should start a word at its circle's edge, not its centre", () => {
    expect(wordAnchor({ x: 200, y: 100, r: 15 }, box)).toMatchObject({
      x: 215,
      leftward: false,
    });
  });

  it("should end a leftward word at its circle's edge", () => {
    expect(wordAnchor({ x: 800, y: 100, r: 15 }, box)).toMatchObject({
      x: 785,
      leftward: true,
    });
  });

  it("should seat the size key in the corner with the fewest marks", () => {
    const marks = [
      { x: 50, y: 700, r: 5 },
      { x: 60, y: 690, r: 5 },
      { x: 950, y: 50, r: 5 },
    ];
    expect(sizeKeyCorner(marks, { w: 120, h: 90 }, box)).toBe("bottom-right");
  });

  it("should prefer the bottom-left corner when corners are equally clear", () => {
    expect(sizeKeyCorner([], { w: 120, h: 90 }, box)).toBe("bottom-left");
  });
});

// gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13): on a 1870x950 screen the 4:3 map was height-bound to 912px wide
// and centred, with two empty bands beside it while the controls sat above it.
describe("point-map web side layout", () => {
  it("should engage only on a screen wider than the plate and its side column", () => {
    expect(sideLayoutCss(".f", 4 / 3)).toMatch(
      /@media \(min-aspect-ratio: 1\.7\d*\)/,
    );
  });

  it("should give the plot its own column the full height of the screen", () => {
    expect(sideLayoutCss(".f", 4 / 3)).toMatch(
      /\.f \.chart-plot \{[^}]*grid-column: 2[^}]*height: 100%/,
    );
  });

  it("should leave a plate as wide as the screen in one column", () => {
    expect(sideLayoutCss(".f", 2.4)).toBe("");
  });
});

// gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13): "Ukraine 6 000 MW", read leftward from its circle, lay over
// the four Ukrainian circles west of it.
describe("point-map word side", () => {
  const box = { x: 0, y: 0, w: 1000, h: 750 };
  const word = { x: 700, y: 500, r: 15, text: "Ukraine 6 000 MW" };
  it("should move a word off the circles on its default side", () => {
    const west = [620, 640, 660].map((x) => ({ x, y: 500, r: 12 }));
    expect(wordAnchor(word, box, west).side).not.toBe("left");
  });

  it("should keep the default side when it is clear", () => {
    expect(wordAnchor(word, box, []).side).toBe("left");
  });
});

// gx-proportional-symbol static (Qwen3.5-9B, 2026-11-13): the highlight note printed "72 sites nucléaires", the count of
// every Nuclear row, while the legibility cut drew 69 of those circles.
// A refusal sent the model between two guards: the staging accepts only the group's size (72), the cut drew 69, and
// "69" was refused as a figure of other rows (q4, same beat). The count the plate draws is code's to print.
describe("setNotesDrawn", () => {
  const notes = () => [
    {
      index: 0,
      do: "highlight",
      kind: "set",
      marks: ["site 1", "site 2", "site 3", "site 4"],
      text: "4 sites nucléaires",
    },
  ];
  it("should print the drawn count in a set note that counts circles the plate leaves out", () => {
    const n = notes();
    setNotesDrawn(n, new Set(["site 1", "site 2", "site 3"]));
    expect(n[0].text).toBe("3 sites nucléaires");
  });
  it("should report the correction it made", () => {
    expect(
      setNotesDrawn(notes(), new Set(["site 1", "site 2", "site 3"])),
    ).toEqual(["gestures[0].note: 4 → 3 (the circles the plate draws)"]);
  });
  it("should leave a set note alone when every circle it counts is drawn", () => {
    const n = notes();
    setNotesDrawn(n, new Set(["site 1", "site 2", "site 3", "site 4"]));
    expect(n[0].text).toBe("4 sites nucléaires");
  });
});

// Web, video and scrolly print a gesture's note from the gestures, not from the still plate's notes.
describe("setGestureNotesDrawn", () => {
  it("should print the drawn count in a group highlight's note", () => {
    const valid = [
      {
        do: "highlight",
        marks: ["site 1", "site 2", "site 3", "site 4"],
        note: "4 sites nucléaires",
      },
    ];
    setGestureNotesDrawn(valid, new Set(["site 1", "site 2"]));
    expect(valid[0].note).toBe("2 sites nucléaires");
  });
});

// gx-proportional-symbol static (Qwen3.5-9B, 2026-11-13): beside the copy the map fills its box and crops the far east,
// and the notes were placed against the whole map: "Ukraine 6 000 MW" ran from 865 to 974 in a 960px frame.
describe("visibleBox", () => {
  const frame = { x: 386, y: 24, width: 550, height: 492 };
  const map = { x: 386, y: 76, width: 640, height: 436 };
  it("should hold a note on the part of a cropped map the frame shows", () => {
    const placed = placeGeoNotes({
      notes: [{ x: 880, y: 300, r: 6, lines: ["Ukraine 6 000 MW"] }],
      box: visibleBox(map, frame),
      widthOf: () => 100,
      lineHeight: 16,
    });
    expect(placed[0].anchor).toBe("end");
  });
});

// gx-proportional-symbol static (2026-11-14): "Ukraine 6 000 MW" sat across Belarus's and Poland's circles — the
// notes kept off each other's words, never off the circles they name.
describe("point-map notes and the circles", () => {
  const box = { x: 0, y: 0, width: 600, height: 400 };
  const note = { x: 300, y: 200, r: 6, lines: ["Ukraine 6 000 MW"] };
  it("should move a note off a neighbouring circle on its first side", () => {
    const placed = placeGeoNotes({
      notes: [note],
      marks: [{ x: 360, y: 200, r: 20 }],
      box,
      widthOf: () => 100,
      lineHeight: 16,
    });
    expect(placed[0].anchor).toBe("end");
  });

  it("should keep a note on the side crossing fewest circles when every side crosses one", () => {
    const placed = placeGeoNotes({
      notes: [note],
      marks: [
        { x: 380, y: 200, r: 10 },
        { x: 400, y: 200, r: 8 },
        { x: 220, y: 200, r: 10 },
        { x: 200, y: 200, r: 8 },
        { x: 300, y: 175, r: 8 },
        { x: 300, y: 225, r: 8 },
      ],
      box,
      widthOf: () => 100,
      lineHeight: 16,
    });
    expect(placed[0].y).toBe(200 - 10 - 16);
  });

  // sealed2-fr-europe-lowest static (2026-11-25): « Ukraine 0.98 children per woman » sat across Belarus's, Lithuania's
  // and Poland's circles, because on one line it was too long for the empty side between Ukraine and the map's edge.
  it("should break a note in two lines when that clears every circle and one line cannot", () => {
    const placed = placeGeoNotes({
      notes: [{ x: 470, y: 200, r: 6, lines: ["Ukraine 0.98 children per woman"] }],
      marks: [
        { x: 400, y: 200, r: 10 },
        { x: 470, y: 175, r: 8 },
        { x: 470, y: 225, r: 8 },
      ],
      box,
      widthOf: (t) => t.length * 6,
      lineHeight: 16,
    });
    expect(placed[0].note.lines).toEqual(["Ukraine 0.98", "children per woman"]);
  });

  it("should keep a note on one line when one line already clears every circle", () => {
    const placed = placeGeoNotes({
      notes: [{ x: 300, y: 200, r: 6, lines: ["Ukraine 0.98 children per woman"] }],
      box,
      widthOf: (t) => t.length * 6,
      lineHeight: 16,
    });
    expect(placed[0].note.lines).toEqual(["Ukraine 0.98 children per woman"]);
  });

  it("should take a clear corner when every side crosses a circle", () => {
    const placed = placeGeoNotes({
      notes: [note],
      marks: [
        { x: 360, y: 200, r: 5 },
        { x: 240, y: 200, r: 5 },
        { x: 300, y: 182, r: 4 },
        { x: 300, y: 218, r: 4 },
      ],
      box,
      widthOf: () => 100,
      lineHeight: 16,
    });
    expect([Math.round(placed[0].x), Math.round(placed[0].y)]).toEqual([307, 177]);
  });
});
