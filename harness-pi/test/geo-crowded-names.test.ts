import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { collisions, svgTextRuns } from "../eval/visual-checks.ts";

// Plan U8 (sealed5 br-states, 2026-11-29): neighbours named together had their names printed on top of each other,
// because seatName fell back to a taken seat once all four round a ring were. The label pass nudges, leads or drops.

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "choropleth.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-static-side-column");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-crowded-test-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const CROWD = ["NLD", "BEL", "DEU", "CZE", "AUT", "POL", "FRA", "ITA"];
let out: { svg: string; log: string } | undefined;
function rendered() {
  if (out) return out;
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  const old = "Of the eleven national agencies that reported, Germany has the highest recycling rate, at 67.8 per cent, and Macedonia has the lowest recycling rate, at 18.4 per cent.";
  const board = readFileSync(join(FIXTURE, "STORYBOARD.md"), "utf8")
    .replaceAll(old, "Germany, at 67.8 per cent, recycles more than each of its neighbours that reported: the Netherlands, Belgium, Austria, Czechia, Poland, France and Italy.")
    .replace(/^subject: .*$/m, 'subject: "Germany against its neighbours the Netherlands, Belgium, Austria, Czechia, Poland, France and Italy"');
  writeFileSync(join(dir, "STORYBOARD.md"), board);
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of ["beat.mjs", "data.json"]) cpSync(join(FIXTURE, f), join(at, f));
  writeFileSync(
    join(at, "gestures.json"),
    JSON.stringify({
      gestures: [
        { do: "highlight", mark: "DEU", note: "{row}, {value}" },
        ...CROWD.filter((k) => k !== "DEU").map((mark) => ({ do: "name", mark })),
      ],
    }),
  );
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
  const log = `${run.stdout}${run.stderr}`;
  const page = existsSync(join(at, "renders")) ? readdirSync(join(at, "renders")).find((f) => f.endsWith(".svg")) : undefined;
  if (!page) throw new Error(`no render:\n${log.slice(0, 2500)}`);
  out = { svg: readFileSync(join(at, "renders", page), "utf8"), log };
  return out;
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static choropleth naming Germany and seven neighbours (end-to-end, no regression; the unit tests hold the mutations)", () => {
  it("should print no name on another", () => {
    const { svg } = rendered();
    expect(svgTextRuns(svg).flatMap((runs) => collisions(runs))).toEqual([]);
  });

  it("should print or account for every name", () => {
    const { svg, log } = rendered();
    const printed = CROWD.filter((k) => svg.includes(`data-geo-name="${k}"`)).length;
    const dropped = (log.match(/no clear place within/g) ?? []).length;
    expect(printed + dropped).toBe(CROWD.length);
  });
});
