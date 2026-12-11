import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { holdsBox } from "../craft/_shared/label-layout.mjs";
import { join, resolve } from "node:path";
import { outlinesItself, reachOf } from "../craft/_shared/gesture-geo-area-shapes.mjs";

// K/AB (sealed3 ob-europe-map static, the 12B and Qwen3.5-9B, 2026-11-27): the marker on France was a ring 43px
// across at its seat, over a country 67px wide in one light class — it covered the middle of France and its western
// border, so the reader saw a grey disc, not France. A place large enough to read by its own border is outlined along
// it; only a place too small for that keeps the ring at its seat.

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "choropleth.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-static-side-column");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-outline-test-${process.pid}`);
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
const marks = (key: string) => [...rendered().matchAll(new RegExp(`<(circle|path)[^>]*data-geo-ring="${key}"`, "g"))].map((m) => m[1]);

describe("which place a marker outlines along its border", () => {
  it("should outline a place at least four minimum rings wide", () => {
    expect(outlinesItself(67, 9)).toBe(true);
  });

  it("should ring a place narrower than that", () => {
    expect(outlinesItself(20, 9)).toBe(false);
  });

  it("should reach as far as a place's farthest edge from its seat", () => {
    expect(reachOf({ d: "M0 0L10 0L10 30Z", seat: { x: 5, y: 5 } })).toBe(25);
  });
});

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth marking a large and a small place", () => {
  it("should outline Germany along its own border", () => {
    expect(marks("DEU").every((m) => m === "path") && marks("DEU").length > 0).toBe(true);
  }, 240_000);

  it("should keep the ring on North Macedonia", () => {
    expect(marks("MKD")).toContain("circle");
  }, 240_000);

  it("should seat Germany's name in its outline or past its bottom, never across the line", () => {
    const ring = rendered().match(/<path[^>]*data-geo-ring="DEU"[^>]*>/)?.[0] ?? "";
    const d = ring.match(/ d="([^"]+)"/)?.[1] ?? "";
    const ys = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1);
    const name = rendered().match(/<text[^>]*data-geo-name="DEU"[^>]*>/)?.[0] ?? "";
    const at = (a: string) => Number(name.match(new RegExp(` ${a}="([^"]+)"`))?.[1]);
    const held = holdsBox(d, { x0: at("x") - 20, x1: at("x") + 20, y0: at("y") - 10, y1: at("y") + 3 });
    expect(held || at("y") > Math.max(...ys)).toBe(true);
  }, 240_000);
});
