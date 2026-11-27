import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Q (12B, sealed3 pacific-top web, 2026-11-27): a bracket on eight Pacific islands' own shares stacked them into one
// bar printed "= 556" and left only American Samoa accented. Shares of their own bases are set apart where they
// stand: every bracketed bar takes the accent, each in its own band. Run through the kit's own runner.
const KIT = join(import.meta.dir, "../craft/web/bar-and-column.gestures");
const SHARED = join(import.meta.dir, "../craft/_shared");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const ACCENT = "#0B7A75";
const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const ROWS = [
  ["American Samoa", 75.8], ["Cook Islands", 72.4], ["Tonga", 72.3], ["Nauru", 71.4], ["Bahamas", 48.4], ["Kuwait", 45.3],
];
const TAKEAWAY = "American Samoa led, and the four highest shares of obese adults were Pacific islands.";
const BEAT = `
import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = data.rows.map((r) => ({ name: r[0], value: r[1] }));
export default {
  eyebrow: "Health · Pacific",
  rows,
  gestures: [
    { do: "highlight", mark: "American Samoa" },
    { do: "bracket", marks: ["American Samoa", "Cook Islands", "Tonga", "Nauru"], label: "Pacific islands", note: "71.4% to 75.8%" },
  ],
  unit: "share of obese adults, 2024",
  format: (v) => v.toFixed(1),
  restLabel: "The ranking alone",
  title: ${JSON.stringify(TAKEAWAY)},
  limits: "Share of adults who are obese, 2024.",
  source: "Source: WHO",
  alt: "Bars ranking six places by the share of obese adults in 2024.",
};
`;

const pages = new Map<string, { html: string; log: string }>();
function render(rows: (string | number)[][] = ROWS, key = "six") {
  const seen = pages.get(key);
  if (seen) return seen;
  const DIR = join(BENCH, "stories", `zz-grouped-bracket-${process.pid}-${key}`);
  const AT = join(DIR, "beats", "1");
  dirs.push(DIR);
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(AT, { recursive: true });
  writeFileSync(join(DIR, "PALETTE.md"), `---\nground: "#FFFFFF"\naccent: "${ACCENT}"\norigin: newsroom\n---\n`);
  writeFileSync(join(DIR, "STORYBOARD.md"), `---\ntakeaway: "${TAKEAWAY}"\nlanguage: en\n---\n`);
  for (const dir of [KIT, SHARED]) for (const f of readdirSync(dir)) if (statSync(join(dir, f)).isFile()) cpSync(join(dir, f), join(AT, f));
  writeFileSync(join(AT, "data.json"), JSON.stringify({ columns: [{ name: "entity", type: "string" }, { name: "share", type: "number" }], rows }));
  writeFileSync(join(AT, "beat.mjs"), BEAT);
  const out = Bun.spawnSync(["bun", join(AT, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  const log = `${out.stdout}${out.stderr}`;
  const renders = join(AT, "renders");
  const page = existsSync(renders) ? readdirSync(renders).find((f) => f.endsWith(".html")) : undefined;
  const done = { html: page ? readFileSync(join(renders, page), "utf8") : "", log };
  pages.set(key, done);
  return done;
}

function plateFills(id: number) {
  const { html, log } = render();
  const plate = html.match(new RegExp(`<svg[^>]*data-plate="${id}"[^>]*>([\\s\\S]*?)</svg>`));
  if (!plate) throw new Error(`no plate ${id} rendered:\n${log.slice(-1500)}`);
  return [...plate[1].matchAll(/<rect[^>]*fill="(#[0-9A-Fa-f]+)"/g)].map((m) => m[1]).filter((f) => f !== "#FFFFFF");
}

describe("the web bar kit's bracket on shares of their own bases", () => {
  it("should accent every bracketed bar where it stands", () => {
    expect(plateFills(1).filter((f) => f.toUpperCase() === ACCENT).length).toBe(4);
  }, 300000);

  it("should keep every row in its own band", () => {
    expect(plateFills(1).length).toBe(ROWS.length);
  }, 300000);
});

// R (12B, sealed3 pacific-top web, 2026-11-27): the page said "12 / 199" under the bars, a fraction no reader can
// parse. With no scope() of its own, the line is a sentence in the story's language, as the static kit already says it.
describe("the web bar kit's line for the rows it leaves out", () => {
  const MANY = [...ROWS, ...Array.from({ length: 60 }, (_, i) => [`Place ${i + 1}`, 40 - i * 0.5])];
  it("should say how many rows are shown in words", () => {
    const { html, log } = render(MANY, "many");
    if (!html) throw new Error(log.slice(-1500));
    expect(html).toMatch(/\b\d+ of 66 shown\./);
  }, 300000);
});
