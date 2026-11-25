import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed2-fr-europe-lowest static choropleth (Qwen3.5-9B, Osaurus, 2026-11-25): a three-line headline and four notes
// left the side column 16px short at every rung of the ladder, so the map was refused as "-Infinitypx of 540px"
// three times running. A wide frame can give its words column more width before it cuts a word: the map narrows,
// the geography scales.

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "choropleth.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-static-side-column");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-static-side-test-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function render(gestures?: object) {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of ["beat.mjs", "data.json", "gestures.json"]) cpSync(join(FIXTURE, f), join(at, f));
  if (gestures) writeFileSync(join(at, "gestures.json"), JSON.stringify(gestures));
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
  return `${run.stdout}${run.stderr}`;
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth whose words overflow the side column", () => {
  it("should widen the words column before refusing the map", () => {
    expect(render()).not.toContain("REFUSED");
  }, 240_000);

  it("should state by how many pixels the words overrun when no width saves the map", () => {
    const long = (who: string, v: string) => `${who}, ${v} per cent: ${"one of the eleven national environment agencies that reported a recycling rate in March 2025, ".repeat(3)}`;
    const out = render({ gestures: [
      { do: "compare", marks: ["DEU", "MKD"], note: "2 countries: Germany 67.8 %, North Macedonia 18.4 %" },
      { do: "highlight", mark: "DEU", note: `${long("Germany", "67.8")}the highest` },
      { do: "name", mark: "MKD", note: `${long("North Macedonia", "18.4")}the lowest` },
    ] });
    expect(out).toMatch(/overrun the room this headline leaves by \d+px/);
  }, 240_000);
});
