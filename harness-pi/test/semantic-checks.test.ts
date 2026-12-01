import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkRenderDir } from "../eval/visual-checks.ts";
import {
  accentDefects,
  gapDefects,
  pageSubjectDefects,
  unmarkedDefects,
  stillRegions,
} from "../eval/semantic-checks.ts";

const ACCENT = "#0B7A75";
const table = {
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "month", type: "date" },
    { name: "value", type: "number" },
  ],
  rows: [
    ["Indonesia", "IDN", "2025-09", 90],
    ["World", "OWID_WRL", "2025-09", 75],
    ["Nevada", "US-NV", "2025-09", 5.2],
    ["Nevada", "US-NV", "2025-10", null],
    ["Nevada", "US-NV", "2025-11", 5.2],
    ["District of Columbia", "US-DC", "2025-09", 5.4],
    ["Texas", "US-TX", "2025-09", 4.1],
  ],
};
const frame = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><rect width="960" height="540" fill="#FFFFFF"></rect>${body}</svg>`;
const text = (x: number, y: number, words: string, fill = "#000000") =>
  `<text x="${x}" y="${y}" font-family="Open Sans" font-size="14" fill="${fill}">${words}</text>`;
// The drawn accent drifts a step from PALETTE's hex (#0b7873 against #0B7A75 in every sealed5 video).
const DRAWN = "#0b7873";

describe("accent off the subject", () => {
  it("should flag a frame whose accent names a place other than the subject", () => {
    const svg = frame(
      text(700, 200, "Indonesia 90%") + text(700, 260, "World 75%", DRAWN),
    );
    const found = accentDefects(svg, {
      places: ["Indonesia"],
      table,
      accent: ACCENT,
    });
    expect(found.map((d) => d.kind)).toEqual(["accent-off-subject"]);
  });

  it("should pass a frame whose accent names the subject", () => {
    const svg = frame(
      text(700, 200, "Indonesia 90%", DRAWN) + text(700, 260, "World 75%"),
    );
    expect(
      accentDefects(svg, { places: ["Indonesia"], table, accent: ACCENT }),
    ).toEqual([]);
  });

  it("should read an accented value by the label on its row", () => {
    const svg = frame(
      text(100, 200, "World") +
        text(400, 200, "75 %", DRAWN) +
        text(100, 260, "Indonesia") +
        text(400, 260, "90 %"),
    );
    expect(
      accentDefects(svg, { places: ["Indonesia"], table, accent: ACCENT }).map(
        (d) => d.kind,
      ),
    ).toEqual(["accent-off-subject"]);
  });

  it("should not read an upper-case eyebrow as the accented mark", () => {
    const svg = frame(
      text(52, 40, "ENERGY · INDONESIA", DRAWN) +
        text(700, 260, "World 75%", DRAWN),
    );
    expect(
      accentDefects(svg, { places: ["Indonesia"], table, accent: ACCENT }).map(
        (d) => d.kind,
      ),
    ).toEqual(["accent-off-subject"]);
  });

  it("should read the last shot of a video's frames file", () => {
    const shot = (body: string) => frame(body);
    const frames = `<svg xmlns="http://www.w3.org/2000/svg">${shot(text(700, 200, "World 75%", DRAWN))}${shot(text(700, 200, "Indonesia 90%", DRAWN))}</svg>`;
    expect(
      accentDefects(frames, { places: ["Indonesia"], table, accent: ACCENT }),
    ).toEqual([]);
  });
});

describe("a gap drawn as a value", () => {
  const props = (y: number, gap: number) => ({
    series: [
      {
        name: "Nevada",
        pts: [
          [2025.66, 5.2, 5.2, 0],
          [2025.75, y, y, gap],
          [2025.83, 5.2, 5.2, 0],
        ],
      },
    ],
    keys: [
      [2025.66, "2025-09"],
      [2025.75, "2025-10"],
      [2025.83, "2025-11"],
    ],
    gaps: [],
  });

  it("should flag a vertex drawn at a month the data leaves empty", () => {
    expect(gapDefects(props(0, 0), table).map((d) => d.kind)).toEqual([
      "gap-drawn",
    ]);
  });

  it("should pass the same month when the line breaks there", () => {
    expect(gapDefects(props(0, 1), table)).toEqual([]);
  });

  it("should pass a month the data holds", () => {
    const whole = props(5.2, 0);
    whole.keys[1][1] = "2025-09";
    expect(gapDefects(whole, table)).toEqual([]);
  });
});

describe("a named subject the map does not show", () => {
  const ctx = { places: ["District of Columbia"], table, accent: ACCENT };

  it("should flag a subject drawn smaller than a reader can find, with no marker", () => {
    const regions = [
      { key: "US-DC", name: "District of Columbia", area: 6 },
      { key: "US-TX", name: "Texas", area: 9000 },
    ];
    expect(
      unmarkedDefects(regions, ["Texas 4.1 %"], ctx).map((d) => d.kind),
    ).toEqual(["subject-unmarked"]);
  });

  it("should pass the same subject when a label on the map names it", () => {
    const regions = [{ key: "US-DC", name: "District of Columbia", area: 6 }];
    expect(
      unmarkedDefects(regions, ["District of Columbia 5.4 %"], ctx),
    ).toEqual([]);
  });

  it("should pass a subject drawn large enough to see", () => {
    expect(
      unmarkedDefects([{ key: "US-TX", name: "Texas", area: 9000 }], [], {
        ...ctx,
        places: ["Texas"],
      }),
    ).toEqual([]);
  });

  it("should match a region by its code when it carries no name", () => {
    expect(
      unmarkedDefects([{ key: "US-DC", area: 6 }], [], ctx).map((d) => d.kind),
    ).toEqual(["subject-unmarked"]);
  });

  it("should read a still's keyed regions and the words drawn in its band", () => {
    const svg = frame(
      `<defs><clipPath id="geo-band"><rect x="0" y="100" width="960" height="400"></rect></clipPath></defs>` +
        text(52, 60, "District of Columbia had the highest rate") +
        `<g clip-path="url(#geo-band)"><g data-geo-key="US-DC"><path d="M 500 300 L 502 300 L 502 302 L 500 302 Z"></path></g></g>`,
    );
    const read = stillRegions(svg);
    expect(read.regions).toEqual([{ key: "US-DC", name: undefined, area: 4 }]);
    expect(
      unmarkedDefects(read.regions, read.mapWords, ctx).map((d) => d.kind),
    ).toEqual(["subject-unmarked"]);
  });
});

describe("a named subject on a web map page", () => {
  const ctx = { places: ["District of Columbia"], table, accent: ACCENT };
  // A web map draws marks keyed p0-cN and names them only on the hit target's data-detail.
  const page = (label: string) =>
    `<!doctype html><html><body style="margin:0"><div style="position:relative;width:100%">${label}<svg class="chart" viewBox="0 0 900 400" style="width:100%;height:auto;display:block"><g data-geo-borders="1"></g>` +
    `<path data-mark="p0-c1" d="M 0 0 L 400 0 L 400 400 L 0 400 Z"></path>` +
    `<path data-mark="p0-c2" d="M 600 200 L 602 200 L 602 202 L 600 202 Z"></path>` +
    `<circle data-mark-ref="p0-c1" data-detail="Texas · 4.1 %" cx="200" cy="200" r="5" fill="transparent"></circle>` +
    `<circle data-mark-ref="p0-c2" data-detail="District of Columbia · 5.4 %" cx="601" cy="201" r="5" fill="transparent"></circle></svg></div></body></html>`;
  const at = (label: string) => {
    const dir = mkdtempSync(join(tmpdir(), "semantic-checks-"));
    writeFileSync(join(dir, "map.html"), page(label));
    return dir;
  };

  it("should flag a subject the page draws as a speck with no label", async () => {
    const found = await checkRenderDir(at(""), ctx);
    expect(found.filter((d) => d.kind === "subject-unmarked").map((d) => d.where)).toEqual(["desktop", "phone"]);
  }, 60000);

  it("should pass the subject when an HTML label sits over the map", async () => {
    const label = `<span style="position:absolute;left:66%;top:48%;font:13px sans-serif">District of Columbia 5.4 %</span>`;
    const found = await checkRenderDir(at(label), ctx);
    expect(found.filter((d) => d.kind === "subject-unmarked")).toEqual([]);
  }, 60000);
});

describe("a named subject across a scrolly's cards", () => {
  const ctx = { places: ["District of Columbia"], table, accent: ACCENT };
  const shot = (where: string, mapWords: string[]) => ({
    viewport: "desktop" as const,
    where,
    read: {
      runs: [],
      clippedRuns: [],
      viewport: { left: 0, top: 0, right: 1280, bottom: 800 },
      share: 0.5,
      regions: [{ key: "US-DC", name: "District of Columbia", area: 6 }],
      mapWords,
    },
  });

  it("should pass a subject one card labels even when another does not", () => {
    expect(
      pageSubjectDefects([shot("card 1", []), shot("card 2", ["District of Columbia 5.4 %"])], ctx),
    ).toEqual([]);
  });

  it("should flag a subject no card labels", () => {
    expect(
      pageSubjectDefects([shot("card 1", []), shot("card 2", [])], ctx).map((d) => d.kind),
    ).toEqual(["subject-unmarked"]);
  });
});
