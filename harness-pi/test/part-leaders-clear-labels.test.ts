import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed6-ca-electricity-mix static (Qwen3.5-9B, 2026-12-09): both notes' leaders ran from the notes column to the
// mid-angle of their arcs and struck through "348.5 TWh / Hydro", the donut's own label for the arc they named.
// A leader lands on the point of its arc nearest the middle whose line crosses no label.

const HARNESS = resolve(import.meta.dirname, "..");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const RUN = join(homedir(), ".splash-harness", "kept-runs", "sealed6-ca-electricity-mix-osaurus-qwen-1796836035662");
const story = join(BENCH, "stories", `zz-part-leaders-test-${process.pid}`);
afterAll(() => rmSync(story, { recursive: true, force: true }));

type P = [number, number];
const cross = (a: P, b: P, c: P, d: P) => {
  const o = (p: P, q: P, r: P) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

describe.skipIf(!existsSync(join(BENCH, "package.json")) || !existsSync(RUN))("a donut's note leaders", () => {
  let svg = "";
  const render = () => {
    if (svg) return svg;
    const at = join(story, "beats", "1");
    mkdirSync(at, { recursive: true });
    for (const f of ["PALETTE.md", "DIRECTION.md", "STORYBOARD.md", "SUBJECTS.md"])
      if (existsSync(join(RUN, f))) cpSync(join(RUN, f), join(story, f));
    for (const src of [join(HARNESS, "craft", "_shared"), join(HARNESS, "craft", "static", "pie-and-donut.gestures")])
      for (const f of readdirSync(src)) cpSync(join(src, f), join(at, f), { recursive: true });
    for (const f of ["data.json", "beat.mjs", "gestures.json"]) cpSync(join(RUN, "beats", "1", f), join(at, f));
    const run = Bun.spawnSync(["bun", "--preload", join(HARNESS, "src", "named-rows-preload.mjs"), join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
    const dir = join(at, "renders");
    const svgs = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".svg")) : [];
    if (!svgs.length) throw new Error(`${run.stdout}${run.stderr}`.slice(-600));
    svg = readFileSync(join(dir, svgs[0]), "utf8");
    return svg;
  };
  const noteLeaders = (s: string) =>
    [...s.matchAll(/<polyline points="([^"]+)"[^>]*stroke-width="0\.7"[^>]*>(?:<\/polyline>)?\s*<circle/g)].map((m) =>
      m[1].trim().split(/\s+/).map((p) => p.split(",").map(Number) as P),
    );

  it("should cross no label the donut prints beside its ring", () => {
    const s = render();
    const boxes = [...s.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*?(?:text-anchor="(\w+)")?[^>]*>([^<]*(?:TWh|Hydro|Wind|Gas)[^<]*)<\/text>/g)]
      .map((m) => {
        const [x, y, size] = [Number(m[1]), Number(m[2]), Number(m[3])];
        const w = m[5].length * size * 0.5;
        const x0 = m[4] === "end" ? x - w : x;
        return { x0, x1: x0 + w, y0: y - size * 0.75, y1: y + size * 0.2, text: m[5] };
      });
    const hits: string[] = [];
    for (const pts of noteLeaders(s))
      for (let k = 1; k < pts.length; k++)
        for (let t = 0; t <= 1; t += 0.01) {
          const [x, y] = [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t];
          const b = boxes.find((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1);
          if (b) { hits.push(`${pts[0]} → ${b.text}`); break; }
        }
    expect([boxes.length > 0, noteLeaders(s).length > 0]).toEqual([true, true]);
    expect(hits).toEqual([]);
  }, 180_000);

  it("should draw no two leaders crossing each other", () => {
    const s = render();
    const segs: [P, P][] = [];
    for (const m of s.matchAll(/<polyline points="([^"]+)"[^>]*stroke-width="0\.7"/g)) {
      const pts = m[1].trim().split(/\s+/).map((p) => p.split(",").map(Number) as P);
      for (let k = 1; k < pts.length; k++) segs.push([pts[k - 1], pts[k]]);
    }
    const crossings: string[] = [];
    for (let i = 0; i < segs.length; i++)
      for (let j = i + 1; j < segs.length; j++)
        if (cross(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) crossings.push(`${segs[i]} × ${segs[j]}`);
    expect(crossings).toEqual([]);
  }, 180_000);
});
