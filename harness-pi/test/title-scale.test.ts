import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { titleScale } from "../craft/_shared/guards.mjs";

// sealed3-ur-world-half (Qwen3.5-9B, video line, 2026-11-27): beat.mjs divided data's per cent column by 100, so the
// axis and the end labels read 0.2…0.6 and "World 0.6" under a title giving 28.8 and 57.8 per cent.
const TITLE = "The share of the world's people living in towns and cities rose from 28.8 per cent in 1950 to 57.8 per cent in 2025.";

describe("titleScale", () => {
  it("should carry fractions to the per cent figures the title states", () => {
    expect(titleScale([0.288, 0.4, 0.578], [TITLE])).toBe(2);
  });

  it("should leave values the title already reads", () => {
    expect(titleScale([28.8, 40, 57.8], [TITLE])).toBe(0);
  });

  it("should leave values when no figure of the title reads at any scale", () => {
    expect(titleScale([0.31, 0.44], [TITLE])).toBe(0);
  });

  it("should not read a year as a figure", () => {
    expect(titleScale([0.195, 0.2025], ["Cities grew from 1950 to 2025."])).toBe(0);
  });
});

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "line.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-title-scale-test-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const BEAT = `
import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const points = data.rows.map((r) => ({ series: r[0], t: r[1], value: r[2] / 100 }));
export default {
  eyebrow: "Urbanisation",
  points,
  unit: "Share of urban population",
  format: (v) => v.toFixed(1),
  gestures: [{ do: "highlight", mark: "World" }],
  title: ${JSON.stringify(TITLE)},
  limits: "Share of people living in urban areas, 1950-2025.",
  source: "UN World Urbanization Prospects.",
  alt: "A line of the urban share of the world and of Africa from 1950 to 2025.",
  check() {},
};
`;

function render() {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  writeFileSync(join(dir, "PALETTE.md"), `---\nground: "#FFFFFF"\naccent: "#0B7A75"\norigin: newsroom\n---\n`);
  writeFileSync(join(dir, "STORYBOARD.md"), `---\nlanguage: en\ntakeaway: ${JSON.stringify(TITLE)}\n---\n`);
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  const rows = Array.from({ length: 76 }, (_, i) => [
    ["World", 1950 + i, Number((28.8 + (29 * i) / 75).toFixed(1))],
    ["Africa", 1950 + i, Number((14.3 + (30 * i) / 75).toFixed(1))],
  ]).flat();
  writeFileSync(join(at, "data.json"), JSON.stringify({ columns: [{ name: "entity", type: "text" }, { name: "year", type: "number" }, { name: "urban_share", type: "number" }], rows }));
  writeFileSync(join(at, "beat.mjs"), BEAT);
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  const renders = join(at, "renders");
  const svg = existsSync(renders) ? readdirSync(renders).find((f) => f.endsWith(".svg")) : undefined;
  return { log: `${run.stdout}${run.stderr}`, svg: svg ? readFileSync(join(renders, svg), "utf8") : "" };
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a line drawn as fractions of a per cent title", () => {
  it("should print its end labels in the title's unit", () => {
    const { svg, log } = render();
    expect(svg, log).toContain(">World 57.8<");
  });
});
