import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed2-fr-europe-lowest seeded (Qwen3.5-9B on Osaurus, 2026-11-26): the reference's floor tick on the class key ran
// down to the top of its own bold limit — "1.50" read with a bar through it. The same touch on the 12B's static map.
const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "choropleth.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-static-side-column");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-static-floor-tick-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function svgs(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? svgs(join(root, e.name)) : e.name.endsWith(".svg") ? [join(root, e.name)] : []));
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth whose key marks a reference floor", () => {
  it("should keep the floor tick clear of its own limit", () => {
    const at = join(dir, "beats", "1");
    mkdirSync(at, { recursive: true });
    for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
    for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
    for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
    cpSync(join(FIXTURE, "data.json"), join(at, "data.json"));
    cpSync(join(FIXTURE, "beat.mjs"), join(at, "beat.mjs"));
    writeFileSync(join(at, "gestures.json"), JSON.stringify({ gestures: [{ do: "reference", mark: ["DEU"], value: 40, note: "40 per cent: Germany is above it" }] }));
    const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
    const file = svgs(dir)[0];
    if (!file) throw new Error(`no svg rendered:\n${String(run.stdout) + String(run.stderr)}`);
    const svg = readFileSync(file, "utf8");
    const tick = svg.match(/<rect x="[\d.]+" y="([\d.]+)" width="2" height="([\d.]+)"/);
    const limit = svg.match(/<text x="[\d.]+" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*font-weight="700"[^>]*>40 %<\/text>/);
    expect(tick && limit ? Number(tick[1]) + Number(tick[2]) + 2 <= Number(limit[1]) - Number(limit[2]) * 0.75 : "no tick or limit").toBe(true);
  }, 240_000);
});
