import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed2-fr-europe-lowest static bubble map (Qwen3.5-9B, Osaurus, 2026-11-25): the journalist's credit ran four lines in
// the side column and, with even the shortest headline, left the panel 34px short at every share — a refusal no form of
// beat.mjs could answer, because the credit is the journalist's, not the beat's. Synthetic data; the plate is baked live.

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "proportional-symbol-symbol-bubble-map.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "bubble-static-long-credit");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-bubble-long-credit-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let out = "";
function render() {
  if (out) return out;
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f), { recursive: true });
  for (const f of ["beat.mjs", "data.json"]) cpSync(join(FIXTURE, f), join(at, f));
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  out = `${run.stdout}${run.stderr}`;
  return out;
}

describe.skipIf(!existsSync(join(BENCH, "package.json")) || !process.env.MAPTILER_KEY)("a static bubble map whose credit is long", () => {
  it("should draw the map rather than refuse the panel", () => {
    expect(render()).not.toContain("REFUSED");
  }, 300_000);

  // The standfirst's first form opens with the journalist's limits; the live plate printed its second, which drops them,
  // while the reading line — the beat's own method sentence — was kept and freed nothing when dropped.
  // Form 1 is the same standfirst under the takeaway, which a short title sends there; the column has no room for both.
  it("should print the standfirst that opens with the journalist's limits", () => {
    expect(render()).toMatch(/ladder: headline \d+, standfirst 2,/);
  }, 300_000);

  it("should set the credit across the foot of the frame", () => {
    expect(render()).toMatch(/credit across the foot/);
  }, 300_000);

  // 540px frame, 52px pad: a map as tall as 436px runs down under the credit's lines.
  it("should end the map above the credit", () => {
    const h = Number(render().match(/credit across the foot · beside · panel \d+px · map \d+ x (\d+)/)?.[1]);
    expect(h).toBeLessThan(540 - 52 * 2);
  }, 300_000);
});

// The same column and the same journalist's credit, in the sibling variants the point-map dispatcher draws.
for (const kit of ["GestureGeoPointStaticContour.tsx", "GestureGeoPointStaticFlow.tsx", "GestureGeoPointStaticLocator.tsx", "GestureGeoPointStaticSymbol.tsx"])
  describe(`${kit}'s credit`, () => {
    const src = readFileSync(join(SHARED, kit), "utf8");
    it("should wrap the credit across the frame on a wide rung", () => {
      expect(src).toMatch(/wrap\(set\(source, body\), wide \? width - PAD \* 2 : panel, body\)/);
    });
    it("should try every beside rung again with the credit wide", () => {
      expect(src).toMatch(/if \(!STACKED\) for \(const rung of \[\.\.\.rungs\]\) rungs\.push\(\{ \.\.\.rung, wide: true \}\);/);
    });
    it("should pass the rung's wide to the layout", () => {
      expect(src).toMatch(/rung\.wide,?\s*\)/);
    });
    it("should give a dropped reading line's room back on a wide rung", () => {
      expect(src).toMatch(/r < 0 && \(STACKED \|\| wide\)|r < 0 && wide\s*\?|readingLines\.length\s*\?[^:]*:\s*limitTop/);
    });
    it("should end the map above a wide credit", () => {
      expect(src).toMatch(/height: fits\.rung\.wide \? layout\.sourceTop - bodyLead - PAD : height - PAD \* 2,/);
    });
  });
