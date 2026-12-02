// A per-type hex kit fell back to the designed Europe grid whatever the story's places, and a LatAm story was refused
// with "the layout has no cell for…" (plan U17). The kit now takes the grid the gesture path already generates.
import { describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { defaultGrid, HEX_GRID, placesCentre } from "../craft/_shared/gesture-geo-area-shapes.mjs";

const HEX = "hex-grid-spatial-binning-and-hex-cartogram";
const shapes = JSON.parse(readFileSync(join(import.meta.dir, "..", "craft", "_shared", "shapes.geojson"), "utf8"));
const LATAM = ["MEX", "GTM", "HND", "NIC", "CRI", "PAN", "COL", "VEN", "ECU", "PER", "BOL", "BRA", "PRY", "URY", "ARG", "CHL"];
const cellsOf = (grid: string[]) => grid.flatMap((r) => r.trim().split(/\s+/)).filter((c) => c !== ".");

describe("the hex grid a kit draws when the beat gives none", () => {
  it("should place every country of a Latin American set", () => {
    expect(cellsOf(defaultGrid(HEX, LATAM, shapes, 1.6)).sort()).toEqual([...LATAM].sort());
  });

  it("should leave no empty band wider than one row in a Latin American grid", () => {
    // One empty row may lead: a hex grid shifts by an even count so its odd rows stay the ones set half right.
    const empty = defaultGrid(HEX, LATAM, shapes, 1.6).map((r) => (cellsOf([r]).length ? "x" : "_")).join("");
    expect(empty.includes("__")).toBe(false);
  });

  it("should keep the designed grid for an all-Europe set", () => {
    expect(defaultGrid(HEX, ["DEU", "FRA", "POL", "ITA", "ESP", "SWE"], shapes, 1.6)).toEqual(HEX_GRID);
  });

  it("should refuse a code no shape knows, naming it", () => {
    expect(() => defaultGrid(HEX, [...LATAM, "BRX"], shapes, 1.6)).toThrow(/BRX/);
  });

  it("should name the nearest known codes for a code no shape knows", () => {
    expect(() => defaultGrid(HEX, [...LATAM, "BRX"], shapes, 1.6)).toThrow(/BRA/);
  });

  it("should seat a Latin American grid over Latin America", () => {
    const [lon, lat] = placesCentre(LATAM, shapes);
    expect([lon > -90 && lon < -45, lat > -35 && lat < 15]).toEqual([true, true]);
  });
});

const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const SHARED = join(import.meta.dir, "..", "craft", "_shared");
function renderKit(format: "static" | "web", fixture: string, ext: string, key: string) {
  const dir = join(BENCH, "stories", `zz-hex-any-region-${format}-${process.pid}`);
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  const FIXTURE = join(import.meta.dir, "fixtures", fixture);
  const KIT = join(import.meta.dir, "..", "craft", format, HEX);
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f), { recursive: true });
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f), { recursive: true });
  for (const f of ["beat.mjs", "data.json"]) cpSync(join(FIXTURE, f), join(at, f));
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: key, MAPTILER_API_KEY: key, REMOTION_MAPTILER_KEY: key, VITE_MAPTILER_KEY: key } });
  const page = existsSync(join(at, "renders")) ? readdirSync(join(at, "renders")).find((f) => f.endsWith(ext)) : undefined;
  const out = page ? readFileSync(join(at, "renders", page), "utf8") : undefined;
  rmSync(dir, { recursive: true, force: true });
  if (!out) throw new Error(`no render:\n${`${run.stdout}${run.stderr}`.slice(-1500)}`);
  return out;
}

let staticSvg: string | undefined;
const staticRender = () => (staticSvg ??= renderKit("static", "hex-grid-latam", ".svg", ""));

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static hex cartogram of Latin America with no grid of its own", () => {
  it("should draw a cell for every one of the sixteen countries", () => {
    expect(LATAM.filter((c) => !staticRender().includes(`>${c}</text>`))).toEqual([]);
  }, 240_000);
});

// The web kit is a live MapTiler map: without a key it refuses by design, so this block is skipped, not passed.
const KEY = ["MAPTILER_KEY", "MAPTILER_API_KEY", "REMOTION_MAPTILER_KEY", "VITE_MAPTILER_KEY"].map((k) => process.env[k]).find(Boolean) ?? "";
let webHtml: string | undefined;
const webRender = () => (webHtml ??= renderKit("web", "hex-grid-latam-web", ".html", KEY));

describe.skipIf(!existsSync(join(BENCH, "package.json")) || !KEY)("a web hex cartogram of Latin America with no grid of its own", () => {
  it("should draw a cell for every one of the sixteen countries", () => {
    expect(LATAM.filter((c) => !webRender().includes(`data-mark="${c}"`))).toEqual([]);
  }, 300_000);

  it("should print the southern cell's latitude as degrees south", () => {
    expect(webRender()).toMatch(/Uruguay, \d+,\d° S\)/);
  }, 300_000);
});
