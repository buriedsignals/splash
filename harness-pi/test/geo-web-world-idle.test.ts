import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed4 Qwen story 1 (2026-11-29): the world web choropleth failed verify-web on the phone — two idle frames of the
// plot differed by 189 to 1553 pixels, which raised the noise floor above the compare control's own repaint. The page
// does not move: once a pointer has crossed it, Chrome re-rasters the 237-country SVG between screenshots, and the
// countries' sub-pixel borders come back anti-aliased differently (measured: 141 of 300 idle pairs). Whether verify-web
// catches it depends on the machine's state, so the test takes the measurement itself: a pointer crosses the plot,
// then 30 idle pairs of the plot are compared with what the compare control repaints. The fixture is a synthetic world set of that shape.

const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "web", "choropleth.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-web-world-idle");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-web-world-idle-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function render() {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of ["beat.mjs", "data.json"]) cpSync(join(FIXTURE, f), join(at, f));
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  const renders = join(at, "renders");
  const page = existsSync(renders) ? readdirSync(renders).find((f) => f.endsWith(".html")) : undefined;
  return { log: `${run.stdout}${run.stderr}`, page: page && join(at, "renders", page) };
}

const apart = (a: Uint8Array, b: Uint8Array) => {
  const [A, B] = [PNG.sync.read(Buffer.from(a)), PNG.sync.read(Buffer.from(b))];
  let n = 0;
  for (let i = 0; i < A.data.length; i += 4) if (A.data[i] !== B.data[i] || A.data[i + 1] !== B.data[i + 1] || A.data[i + 2] !== B.data[i + 2]) n++;
  return n;
};

/**
 * The plot's worst idle jitter and what the compare control repaints, as verify-web weighs them: a pointer crosses
 * the plot, then `frames` pairs of idle screenshots 40 ms apart; then the control is switched on.
 */
async function noiseAndRepaint(file: string, frames = 30) {
  const { resolveChrome } = await import(join(HARNESS, "..", "shared", "design-base", "chrome.mjs"));
  const browser = await puppeteer.launch({ headless: true, executablePath: resolveChrome() });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 1 });
    await page.goto(`file://${file}`, { waitUntil: "load" });
    await Bun.sleep(800);
    const clip = await page.$eval(".chart-plot", (e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.floor(r.left), y: Math.floor(r.top), width: Math.ceil(r.width), height: Math.ceil(r.height) };
    });
    await page.mouse.move(clip.x + clip.width / 2, clip.y + clip.height / 2);
    await page.mouse.move(2, 2);
    let noise = 0;
    let rest = await page.screenshot({ clip });
    for (let k = 0; k < frames; k++) {
      await Bun.sleep(40);
      const now = await page.screenshot({ clip });
      noise = Math.max(noise, apart(rest, now));
      rest = now;
    }
    await page.click("#gesture-1-on");
    await page.mouse.move(2, 2);
    await Bun.sleep(300);
    return { noise, repaint: apart(rest, await page.screenshot({ clip })) };
  } finally {
    await browser.close();
  }
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("the web world choropleth on a phone", () => {
  it("should keep its idle noise four times below what its compare control repaints", async () => {
    const { log, page } = render();
    expect(page, log).toBeDefined();
    const { noise, repaint } = await noiseAndRepaint(page!);
    expect(noise * 4).toBeLessThan(repaint);
  }, 300_000);
});
