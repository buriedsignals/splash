import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed2-fr-europe-lowest static choropleth (Qwen3.5-9B, Osaurus, 2026-11-25): five classes did not fit one row of
// the side column, and the first limit of the second row was centred on the column's left edge — "1.54 children"
// ran past the margin, off the plate.

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "choropleth.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-static-side-column");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-static-key-wrap-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function svgs(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? svgs(join(root, e.name)) : e.name.endsWith(".svg") ? [join(root, e.name)] : [],
  );
}

function render() {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of ["data.json", "gestures.json"]) cpSync(join(FIXTURE, f), join(at, f));
  const beat = readFileSync(join(FIXTURE, "beat.mjs"), "utf8")
    .replace("breaks: [20, 40, 60],", "breaks: [20, 30, 40, 50, 60],")
    .replace("format: (v) => `${v} %`,", "format: (v) => `${v} per cent recycled`,");
  writeFileSync(join(at, "beat.mjs"), beat);
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
  const out = `${run.stdout}${run.stderr}`;
  const file = svgs(dir)[0];
  if (!file) throw new Error(`no svg rendered:\n${out.slice(-2000)}`);
  return readFileSync(file, "utf8");
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth whose class key wraps to a second row", () => {
  it("should keep every class limit inside the words column", () => {
    const svg = render();
    const left = Math.min(...[...svg.matchAll(/<text x="([\d.]+)"[^>]*>[^<]*per cent[^<]*<\/text>/g)].filter((m) => !/text-anchor/.test(m[0])).map((m) => Number(m[1])));
    const centred = [...svg.matchAll(/<text x="([\d.]+)"[^>]*text-anchor="middle"[^>]*>(\d+ per cent recycled)<\/text>/g)].map((m) => Number(m[1]));
    expect(centred.length).toBeGreaterThan(0);
    expect(Math.min(...centred)).toBeGreaterThan(left + 20);
  }, 240_000);

  it("should still print every class limit", () => {
    const svg = render();
    const printed = [20, 30, 40, 50, 60].filter((v) => svg.includes(`>${v} per cent recycled</text>`));
    expect(printed).toEqual([20, 30, 40, 50, 60]);
  }, 240_000);
});
