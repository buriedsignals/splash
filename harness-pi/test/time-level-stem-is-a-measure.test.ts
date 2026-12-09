import { afterAll, describe, expect, it, setDefaultTimeout } from "bun:test";

// Every case spawns a whole render (several seconds), past bun's 5 s default.
setDefaultTimeout(180_000);
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed2-wp-world-rise seeded (Qwen3.5-9B on Osaurus, 2026-11-26): a compare of World's 1990 and 2025 readings drew the
// rise as a stem at 1990 in the accent, as thick as World's own line — it read as a spike in the data, World jumping to
// 27 % in 1990. The stem measures a height; it is not a reading.
const HARNESS = resolve(import.meta.dirname, "..");
const SHARED = join(HARNESS, "craft", "_shared");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-level-stem-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const ACCENT = "#0B7A75";

const rows: [string, number, number][] = [];
for (let t = 1980; t <= 2025; t++) {
  rows.push(["World", t, Math.round((5 + (t - 1980) * 0.48) * 10) / 10]);
  rows.push(["Europe", t, Math.round((9 + (t - 1980) * 0.52) * 10) / 10]);
}
const world = (t: number) => rows.find((r) => r[0] === "World" && r[1] === t)![2];

function render(format: "static" | "web" | "video" | "scrolly", note = `${world(1990)} in 1990, ${world(2025)} in 2025`) {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  writeFileSync(join(dir, "PALETTE.md"), `---\nground: "#FFFFFF"\naccent: "${ACCENT}"\norigin: newsroom\n---\n`);
  writeFileSync(join(dir, "STORYBOARD.md"), `---\ntakeaway: "The world's share rose from ${world(1990)} per cent in 1990 to ${world(2025)} per cent in 2025."\nlanguage: "en"\n---\n`);
  writeFileSync(join(at, "BRIEF.md"), `---\ntype: line\nformat: ${format}\nmedium: chart\n---\n`);
  const kit = join(HARNESS, "craft", format, "line.gestures");
  for (const f of readdirSync(kit)) cpSync(join(kit, f), join(at, f), { recursive: true });
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f), { recursive: true });
  writeFileSync(join(at, "data.json"), JSON.stringify({ columns: [{ name: "entity" }, { name: "year" }, { name: "share" }], rows }));
  const card = (text: string) => (format === "scrolly" ? { card: text } : {});
  const COMPARE = JSON.stringify({ do: "compare", marks: ["1990 · World", "2025 · World"], note, ...card(`The world stood at ${world(1990)} in 1990 and ${world(2025)} in 2025.`) });
  const HIGHLIGHT = JSON.stringify({ do: "highlight", mark: "World", ...card("The world's share, year by year.") });
  writeFileSync(
    join(at, "beat.mjs"),
    `import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
export default {
  eyebrow: "Shares",
  points: data.rows.map((r) => ({ series: r[0], t: r[1], value: r[2] })),
  unit: "Share (%)",
  format: (v) => v.toFixed(1),
  restLabel: "The whole series",
  gestures: ${format === "video" ? `[{ do: "reveal", mark: "World" }, ${COMPARE}, { do: "pull-back", mark: "World" }]` : `[${HIGHLIGHT}, ${COMPARE}]`},
  title: "The world's share rose from ${world(1990)} per cent in 1990 to ${world(2025)} per cent in 2025.",
  limits: ["Synthetic shares."],
  source: "Source: synthetic",
  alt: "A line of the world's share from 1980 to 2025.",
};
`,
  );
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  const renders = join(at, "renders");
  const out = existsSync(renders) ? readdirSync(renders).filter((f) => /\.(svg|html)$/.test(f)).map((f) => readFileSync(join(renders, f), "utf8")).join("") : "";
  return { output: `${run.stdout}${run.stderr}`, out };
}

const widthOf = (tag: string) => Number(tag.match(/stroke-width="([\d.]+)"/)?.[1] ?? NaN);
const strokeOf = (tag: string) => tag.match(/stroke="(#[0-9a-f]{6})"/i)?.[1]?.toLowerCase();
// The accent is the drawn plate's own (contrast may shift the palette's): the stroke of the thickest open path, the
// subject's line. The stem is the vertical line in that stroke.
function stemAndLine(markup: string) {
  const paths = [...markup.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]).filter((t) => /fill="none"/.test(t) && Number.isFinite(widthOf(t)));
  const line = paths.sort((a, b) => widthOf(b) - widthOf(a))[0];
  const accent = line && strokeOf(line);
  const stem = [...markup.matchAll(/<line\b[^>]*>/g)].map((m) => m[0]).find((t) => strokeOf(t) === accent && t.match(/x1="([\d.]+)"/)?.[1] === t.match(/x2="([\d.]+)"/)?.[1]);
  return { stem: stem ? widthOf(stem) : NaN, line: line ? widthOf(line) : NaN };
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a compare's level stem", () => {
  for (const format of ["static", "web", "video", "scrolly"] as const)
    it(`should draw the ${format} stem thinner than the series it measures`, () => {
      const { out, output } = render(format);
      const { stem, line } = stemAndLine(out);
      expect({ thinner: stem <= line * 0.5, stem, line, output: Number.isFinite(stem) ? "" : output.slice(-800) }).toMatchObject({ thinner: true });
    });
});

// The same run's note read "1990 : 9.3%, up to 27.0% by 2025": the story's language reaches the gesture check.
describe.skipIf(!existsSync(join(BENCH, "package.json")))("an English story's compare note", () => {
  it("should print its colon unspaced", () => {
    const { out } = render("static", `1990 : ${world(1990)}, up to ${world(2025)} by 2025`);
    expect(out).toContain(`1990: ${world(1990)}, up to`);
  });
});
