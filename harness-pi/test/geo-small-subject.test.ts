// A named subject too small to see gets a dot and its name (plan U16). sealed5 us-states-map left DC as a speck with
// no label on both students, and sealed5 cc-asia-map (12B) rang East Timor with a 9px circle and no name: a reader
// could not tell which speck the takeaway was about.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { layoutCells } from "../craft/_shared/gesture-geo-area-shapes.mjs";
import { drawnArea, smallSubjects } from "../craft/_shared/small-subject.mjs";

const HARNESS = resolve(import.meta.dirname, "..");
const SHARED = join(HARNESS, "craft", "_shared");
const world = JSON.parse(readFileSync(join(SHARED, "shapes.geojson"), "utf8"));
const admin1 = JSON.parse(readFileSync(join(SHARED, "admin1.geojson"), "utf8"));
const BOX = { x: 0, y: 0, width: 960, height: 400 };

const usCells = () => {
  const features = admin1.features.filter((f: { properties: { adm0: string } }) => f.properties.adm0 === "USA");
  const rows = features.map((f: { properties: { iso: string; name: string } }, i: number) => ({ key: f.properties.iso, name: f.properties.name, value: 3 + (i % 5) }));
  return layoutCells("choropleth", { rows, shapes: { type: "FeatureCollection", features }, box: BOX }).cells;
};
const ASIA = "LAO TLS PRK IND CHN BRN KHM VNM THA MMR BGD NPL BTN LKA PAK MYS IDN PHL MNG KOR JPN".split(" ");
const asiaCells = () => layoutCells("choropleth", { rows: ASIA.map((key, i) => ({ key, name: key, value: 10 + i * 4 })), shapes: world, box: BOX }).cells;

describe("the area a path draws", () => {
  it("should read a 10 by 20 rectangle as 200", () => {
    expect(drawnArea("M 0 0 h 10 v 20 h -10 Z")).toBe(200);
  });

  it("should add every ring of a multi-part place", () => {
    expect(drawnArea("M0,0L10,0L10,10L0,10Z M20,20L30,20L30,30L20,30Z")).toBe(200);
  });
});

describe("which subjects are too small to see", () => {
  it("should find DC on a map of the US states", () => {
    expect(smallSubjects(usCells(), ["US-DC", "US-TX"])).toEqual(["US-DC"]);
  });

  it("should find Timor-Leste on a map of Asia", () => {
    expect(smallSubjects(asiaCells(), ["TLS"])).toEqual(["TLS"]);
  });

  it("should leave India out", () => {
    expect(smallSubjects(asiaCells(), ["IND"])).toEqual([]);
  });

  it("should leave out a small place that is not a subject", () => {
    expect(smallSubjects(asiaCells(), ["IND", "TLS"]).includes("BRN")).toBe(false);
  });
});

const FIXTURE = join(import.meta.dirname, "fixtures", "geo-small-subject-asia");
const KIT = join(HARNESS, "craft", "static", "choropleth.gestures");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-small-subject-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let svg = "";
function rendered() {
  if (svg) return svg;
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of ["beat.mjs", "data.json", "gestures.json"]) cpSync(join(FIXTURE, f), join(at, f));
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
  const page = existsSync(join(at, "renders")) ? readdirSync(join(at, "renders")).find((f) => f.endsWith(".svg")) : undefined;
  if (!page) throw new Error(`no render:\n${`${run.stdout}${run.stderr}`.slice(-1500)}`);
  svg = readFileSync(join(at, "renders", page), "utf8");
  return svg;
}
const has = (attr: string, key: string) => new RegExp(`${attr}="${key}"`).test(rendered());

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static map of Asia whose subjects include Timor-Leste", () => {
  it("should put a locator dot on Timor-Leste, which the takeaway names and no gesture marks", () => {
    expect(has("data-geo-small", "TLS")).toBe(true);
  }, 240_000);

  it("should print Timor-Leste's name beside its dot", () => {
    expect(has("data-geo-name", "TLS")).toBe(true);
  }, 240_000);

  it("should put no locator dot on India", () => {
    expect(has("data-geo-small", "IND")).toBe(false);
  }, 240_000);

  it("should put no locator dot on Brunei, which no gesture names", () => {
    expect(has("data-geo-small", "BRN")).toBe(false);
  }, 240_000);
});

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a scrolly map of the US states", () => {
  const svg = async (first: Record<string, number>) => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    // #shared resolves from the bench's package.json, as at render time: the kit is copied into a bench beat folder.
    const at = join(BENCH, "stories", `zz-small-scrolly-${process.pid}`);
    rmSync(at, { recursive: true, force: true });
    mkdirSync(at, { recursive: true });
    cpSync(SHARED, at, { recursive: true });
    const { GestureGeoAreaScrolly } = await import(join(at, "GestureGeoAreaScrolly.tsx"));
    rmSync(at, { recursive: true, force: true });
    const features = admin1.features.filter((f: { properties: { adm0: string } }) => f.properties.adm0 === "USA");
    const rows = features.map((f: { properties: { iso: string; name: string } }, i: number) => ({ key: f.properties.iso, name: f.properties.name, value: 3 + (i % 5) }));
    const reg = { fontFamily: "serif", fontSize: 14, fontWeight: 400, lineHeight: 1.2, letterSpacing: 0 };
    return renderToStaticMarkup(
      createElement(GestureGeoAreaScrolly, {
        variant: "choropleth",
        rows,
        shapes: { type: "FeatureCollection", features },
        breaks: [4, 6],
        format: String,
        first,
        classLabels: ["< 4", "4 – 6", "≥ 6"],
        missingLabel: "",
        unit: "",
        alt: "US states",
        regs: { axis: reg, annot: reg },
        direction: { ground: "#fbf7ef", accent: "#0b6e69", stroke: 1 },
        ground: "#fbf7ef",
        ink: "#1a1a1a",
        muted: "#6b6b6b",
      }),
    );
  };

  it("should draw a dot for DC that shows with DC's name", async () => {
    expect((await svg({ "n:US-DC": 1 })).match(/<circle[^>]*data-geo-small="US-DC"[^>]*>/)?.[0]).toContain('opacity="1"');
  });

  it("should draw no dot for Texas", async () => {
    expect(await svg({})).not.toContain('data-geo-small="US-TX"');
  });
});

describe("the scrolly drive", () => {
  it("should show a small place's dot when the state shows its name", async () => {
    const { applyGeoAreaState } = await import("../craft/_shared/gesture-geo-area-scrolly.mjs");
    const el = (attrs: Record<string, string>) => ({ getAttribute: (k: string) => attrs[k] ?? null, setAttribute: (k: string, v: string) => void (attrs[k] = v), attrs });
    const dot = el({ "data-geo-small": "US-DC", opacity: "0" });
    const svg = { ...el({ "data-frame-w": "900" }), getBoundingClientRect: () => ({ width: 900, height: 600 }), querySelectorAll: (q: string) => (q === "[data-geo-small]" ? [dot] : []) };
    applyGeoAreaState({ querySelector: () => svg } as any, { "n:US-DC": 1 }, { resized: true });
    expect(dot.attrs.opacity).toBe("1");
  });
});

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a web map of Asia naming Timor-Leste", () => {
  const dir = join(BENCH, "stories", `zz-small-web-${process.pid}`);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  let page: string | undefined;
  const html = () => {
    if (page !== undefined) return page;
    const at = join(dir, "beats", "1");
    const fixture = join(import.meta.dir, "fixtures", "geo-small-subject-asia");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(at, { recursive: true });
    for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(fixture, f), join(dir, f));
    for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
    for (const f of readdirSync(join(HARNESS, "craft", "web", "choropleth.gestures"))) cpSync(join(HARNESS, "craft", "web", "choropleth.gestures", f), join(at, f));
    for (const f of ["beat.mjs", "data.json"]) cpSync(join(fixture, f), join(at, f));
    Bun.write(join(at, "gestures.json"), JSON.stringify({ gestures: [{ do: "highlight", mark: "PRK" }, { do: "name", mark: "TLS" }] }));
    const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
    const file = existsSync(join(at, "renders")) ? readdirSync(join(at, "renders")).find((f) => f.endsWith(".html")) : undefined;
    if (!file) throw new Error(`no render:\n${`${run.stdout}${run.stderr}`.slice(0, 2500)}`);
    page = readFileSync(join(at, "renders", file), "utf8");
    return page;
  };

  it("should put a locator dot on Timor-Leste", () => {
    expect(html()).toContain('data-geo-small="TLS"');
  }, 120_000);

  it("should put no locator dot on North Korea", () => {
    expect(html()).not.toContain('data-geo-small="PRK"');
  }, 120_000);
});

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a video map of Asia naming Timor-Leste (look stills only)", () => {
  const dir = join(BENCH, "stories", `zz-small-video-${process.pid}`);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  let log: string | undefined;
  const rendered = () => {
    if (log !== undefined) return log;
    const at = join(dir, "beats", "1");
    const fixture = join(import.meta.dir, "fixtures", "geo-small-subject-asia");
    const kit = join(HARNESS, "craft", "video", "choropleth.gestures");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(at, { recursive: true });
    for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(fixture, f), join(dir, f));
    for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
    for (const f of readdirSync(kit)) cpSync(join(kit, f), join(at, f));
    for (const f of ["beat.mjs", "data.json"]) cpSync(join(fixture, f), join(at, f));
    Bun.write(join(at, "gestures.json"), JSON.stringify({ gestures: [{ do: "highlight", mark: "PRK" }, { do: "name", mark: "TLS" }, { do: "pull-back" }] }));
    const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs"), "--look-only"], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
    log = `${run.stdout}${run.stderr}`;
    if (run.exitCode !== 0) throw new Error(log.slice(0, 2500));
    return log;
  };

  it("should mark Timor-Leste as a place dotted when named", () => {
    expect(rendered().match(/dotted when named \(too small to see\): (.*)/)?.[1].split(", ")).toContain("TLS");
  }, 180_000);

  it("should not dot India", () => {
    expect(rendered().match(/dotted when named \(too small to see\): (.*)/)?.[1].split(", ")).not.toContain("IND");
  }, 180_000);
});
