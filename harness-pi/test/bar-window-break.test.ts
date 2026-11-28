// sealed3-ur-world-map (Qwen3.5-9B, web bars, 2026-11-27): two windows of six rows, around Japan (20th of 237) and
// India, were drawn as one run with no break: it read as one ranking, with Japan at its top.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { breaksOf } from "../craft/_shared/gesture-core.mjs";

const ROWS = Array.from({ length: 40 }, (_, i) => ({ name: `Country ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? "a" : ""}`, value: 100 - i * 2 }));

describe("the rows a window draws out of a longer list", () => {
  it("should break before each run that skips rows, and before the first when rows above it are left out", () => {
    const drawn = [ROWS[19], ROWS[20], ROWS[21], ROWS[33], ROWS[34]];
    expect(breaksOf(ROWS, drawn)).toEqual([{ at: 0, skipped: 19 }, { at: 3, skipped: 11 }]);
  });
  it("should not break a run that skips nothing", () => {
    expect(breaksOf(ROWS, ROWS.slice(0, 5))).toEqual([]);
  });
});

const CHECKOUT = resolve(import.meta.dirname, "..", "..");
const kit = (format: string) => join(CHECKOUT, "harness-pi", "craft", format, "bar-and-column.gestures");
const SHARED = join(CHECKOUT, "harness-pi", "craft", "_shared");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

const T = ROWS[19]!;
const U = ROWS[34]!;
const TAKEAWAY = `In 2025 ${T.name} was ${T.value} per cent urban and ${U.name} ${U.value} per cent.`;

function render(format: string) {
    const dir = join(BENCH, "stories", `zz-window-break-${format}-${process.pid}`);
    scratch.push(dir);
    const at = join(dir, "beats", "1");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(at, { recursive: true });
    writeFileSync(join(dir, "PALETTE.md"), `---\nground: "#FFFFFF"\naccent: "#0B7A75"\norigin: newsroom\n---\n`);
    writeFileSync(join(dir, "STORYBOARD.md"), `---\nlanguage: en\ntakeaway: "${TAKEAWAY}"\nsubject: "${T.name} and ${U.name}"\n---\n`);
    for (const f of readdirSync(kit(format))) cpSync(join(kit(format), f), join(at, f));
    for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
    writeFileSync(join(at, "data.json"), JSON.stringify({ columns: [{ name: "entity", type: "string" }, { name: "share", type: "number" }], rows: ROWS.map((r) => [r.name, r.value]) }));
    writeFileSync(
      join(at, "beat.mjs"),
      `import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = data.rows.map((r) => ({ name: r[0], value: r[1] }));
export default {
  eyebrow: "Urbanisation · World",
  rows,
  gestures: [...(${JSON.stringify(format)} === "scrolly" ? [{ do: "reveal", card: "Forty countries, from the most urban down; ${T.name} stands at ${T.value}." }] : []), { do: "highlight", marks: ${JSON.stringify([T.name, U.name])}, card: ${JSON.stringify(TAKEAWAY)} }],
  unit: "% urban, 2025",
  format: (v) => String(v),
  restLabel: "The ranking alone",
  title: ${JSON.stringify(TAKEAWAY)},
  limits: "Share of people living in urban areas, 2025.",
  source: "UN DESA",
  alt: "Bars of urban shares; ${T.name} ${T.value}, ${U.name} ${U.value}.",
  check() {},
};
`,
    );
    const out = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
    const renders = join(at, "renders");
    const page = existsSync(renders) ? readdirSync(renders).find((f) => f.endsWith(".html")) : undefined;
    return page ? readFileSync(join(renders, page), "utf8") : `${out.stdout}${out.stderr}`;
}
const breaksIn = (html: string) => [...html.matchAll(/data-break="(\d+)"/g)].map((m) => Number(m[1]));

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a bar page drawing two windows of a long list", () => {
  it("should draw a break where the rows skip, on the web page's resting plate", () => {
    const html = render("web");
    expect(breaksIn(html.match(/<svg[^>]*data-plate="0"[\s\S]*?<\/svg>/)?.[0] ?? html.slice(-2000))).toEqual([19, 4]);
  }, 240_000);

  it("should draw a break where the rows skip, in the scrolly", () => {
    expect(breaksIn(render("scrolly"))).toEqual([19, 4]);
  }, 240_000);
});

// The video's break is drawn only while every row holds its own slot: a reorder moves rows across it.
const flat = mkdtempSync(join(tmpdir(), "splash-bar-break-"));
cpSync(SHARED, flat, { recursive: true });
cpSync(join(CHECKOUT, "harness-pi", "craft", "video", "bar-and-column.gestures", "scene.mjs"), join(flat, "scene.mjs"));
const { sceneAt } = await import(join(flat, "scene.mjs"));
const sceneOf = (slot1: number) => {
  const state = { lo: 0, hi: 1, grown: 1, ink: 1, release: 0, title: 0, furniture: 1, source: 0, slot0: 0, slot1, accent0: 0, accent1: 0, ring0: 0, ring1: 0, back0: 0, back1: 0 };
  return sceneAt(
    {
      states: Array.from({ length: 6 }, () => state),
      windows: {},
      timing: {},
      linear: [],
      layout: { valueLeft: 0, span: 1000, plotTop: 0, plotBottom: 200, pitch: 100, barTop: 20, barH: 60, gap: 10, nameDy: 50, countShift: 0, content: { left: 0, right: 1200 }, breaks: [{ at: 1, skipped: 5 }] },
      frame: { width: 1200, height: 200 },
      hasReveal: false,
      rows: [
        { key: "A", value: 0.7, rank: 0, count: { width: 60 } },
        { key: "B", value: 0.3, rank: 1, count: { width: 60 } },
      ],
      plan: [],
      notes: [],
      captions: [],
      bracketLabels: [],
    },
    0,
  );
};

describe("a video frame over two windows of a long list", () => {
  it("should hold the break while each row sits in its own slot", () => {
    expect(sceneOf(1).inOrder).toBe(true);
  });
  it("should drop the break while a row is moved out of its slot", () => {
    expect(sceneOf(0.5).inOrder).toBe(false);
  });
});
