import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { measureText } from "../../shared/chart-beat/render-still.mjs";

// sealed2-fr-europe-lowest static choropleth (Qwen3.5-9B, Osaurus, 2026-11-25): five classes did not fit one row of
// the side column, and the first limit of the second row was centred on the column's left edge — "1.54 children"
// ran past the margin, off the plate.
// sealed2-fr-europe-lowest static choropleth (12B, Osaurus, 2026-11-26): the second row's first limit, set from its
// edge, ran under the next limit, centred on its own: "1.60 children p1.80 children per woman".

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

function render(format = "`${v} per cent recycled`") {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of ["data.json", "gestures.json"]) cpSync(join(FIXTURE, f), join(at, f));
  const beat = readFileSync(join(FIXTURE, "beat.mjs"), "utf8")
    .replace("breaks: [20, 40, 60],", "breaks: [20, 30, 40, 50, 60],")
    .replace("format: (v) => `${v} %`,", `format: (v) => ${format},`);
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

  it("should never set two class limits over each other", () => {
    const svg = render();
    const labels = [...svg.matchAll(/<text ([^>]*)>(\d+ per cent recycled)<\/text>/g)].map((m) => {
      const a = (k: string) => m[1].match(new RegExp(`${k}="([^"]*)"`))?.[1];
      const w = measureText(m[2], { fontSize: Number(a("font-size")), fontWeight: Number(a("font-weight") ?? 400), fontFamily: a("font-family") });
      const x = Number(a("x"));
      const left = a("text-anchor") === "middle" ? x - w / 2 : x;
      return { y: Number(a("y")), left, right: left + w };
    });
    const rows = Object.values(Object.groupBy(labels, (l) => String(l.y))).map((r) => r!.sort((p, q) => p.left - q.left));
    expect(rows.length).toBeGreaterThan(1);
    const overlaps = rows.flatMap((r) => r.slice(1).filter((l, i) => l.left < r[i].right + 4));
    expect(overlaps).toEqual([]);
  }, 240_000);

  it("should still print every class limit", () => {
    const svg = render();
    const printed = [20, 30, 40, 50, 60].filter((v) => svg.includes(`>${v} per cent recycled</text>`));
    expect(printed).toEqual([20, 30, 40, 50, 60]);
  }, 240_000);
});

// The same run: every limit repeated "children per woman" under the unit line that already said it, the key took three
// rows, and the standfirst left the column to make room.
describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth whose limits end with the unit printed above them", () => {
  it("should print each limit as its figure alone", () => {
    const svg = render("`${v} per cent`");
    const printed = [20, 30, 40, 50, 60].filter((v) => new RegExp(`>${v}</text>`).test(svg));
    expect(printed).toEqual([20, 30, 40, 50, 60]);
  }, 240_000);
});
