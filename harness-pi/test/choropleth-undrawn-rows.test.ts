import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { keepDrawnRows } from "../craft/_shared/world-codes.mjs";

// A world choropleth (12B on Osaurus, 2026-11-29) passed every row of an Our World in Data table: "GIB" (Gibraltar,
// no shape at world scale) and "OWID_WRL" (World) were refused and the model was told the kit drew Europe only. The
// gesture kits leave such rows out (rowsOnMap); the per-type choropleth kits refused them.
const HARNESS = resolve(import.meta.dirname, "..");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const story = join(BENCH, "stories", `zz-undrawn-rows-${process.pid}`);
afterAll(() => rmSync(story, { recursive: true, force: true }));

const ROWS = [
  { iso: "TCD", name: "Chad", value: 13.4 },
  { iso: "SSD", name: "South Sudan", value: 5.4 },
  { iso: "FRA", name: "France", value: 100 },
  { iso: "GIB", name: "Gibraltar", value: 100 },
  { iso: "OWID_WRL", name: "World", value: 91.9 },
];

describe("keepDrawnRows", () => {
  it("should leave out the world aggregate and a territory the map has no shape for", () => {
    const beat = { rows: ROWS.map((r) => ({ ...r })) };
    keepDrawnRows(beat, new Set(["TCD", "SSD", "FRA"]));
    expect(beat.rows.map((r) => r.iso)).toEqual(["TCD", "SSD", "FRA"]);
  });

  it("should keep a key that is no code, for the join to refuse", () => {
    const beat = { rows: [...ROWS.slice(0, 3), { iso: "Chad", name: "Chad", value: 13.4 }] };
    keepDrawnRows(beat, new Set(["TCD", "SSD", "FRA"]));
    expect(beat.rows.map((r) => r.iso)).toContain("Chad");
  });
});

function joinIn(format: string, script: string): string {
  const at = join(story, format, "beats", "1");
  mkdirSync(at, { recursive: true });
  for (const src of [join(HARNESS, "craft", "_shared"), join(HARNESS, "craft", format, "choropleth")])
    for (const f of readdirSync(src)) cpSync(join(src, f), join(at, f), { recursive: true });
  writeFileSync(join(at, "probe.mjs"), script);
  const run = Bun.spawnSync(["bun", join(at, "probe.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  return `${run.stdout}${run.stderr}`;
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("the per-type choropleth kits' join", () => {
  it("should let the static kit's join pass a world table with the aggregate and a shapeless territory", () => {
    const out = joinIn("static", `import { loadSubject } from "./choropleth-machinery.mjs";
const beat = { rows: ${JSON.stringify(ROWS)}, subject: "SSD", named: ["SSD"], breaks: [25, 50, 75], format: (v) => String(v), unit: "%" };
try { loadSubject(beat, import.meta.dirname); } catch (e) { if (/join fails/.test(e.message)) console.log("JOIN-REFUSED " + e.message); }
console.log("ROWS " + beat.rows.map((r) => r.iso).join(","));`);
    expect(out).toMatch(/^ROWS TCD,SSD,FRA$/m);
  }, 60_000);

  it("should let the video kit's join pass a world table with the aggregate and a shapeless territory", () => {
    const out = joinIn("video", `import { readingOf } from "./subject.mjs";
const beat = { rows: ${JSON.stringify(ROWS)}, subject: "SSD", breaks: [25, 50, 75] };
try { readingOf(beat, import.meta.dirname); } catch (e) { if (/no country for/.test(e.message)) console.log("JOIN-REFUSED " + e.message); }
console.log("ROWS " + beat.rows.map((r) => r.iso).join(","));`);
    expect(out).toMatch(/^ROWS TCD,SSD,FRA$/m);
  }, 60_000);
});
