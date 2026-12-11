// Whether a page's drawing comes to rest. verify-web.mjs compares two frames taken 40 ms apart, right after it resizes
// the window: Chrome is still re-drawing the edges of a detailed map then (about 380 of 71,286 pixels, gone after
// 100 ms), so one run in four failed "still enough between two frames" on a page that never moves
// (geo-small-subject fixture, 2026-12-11). The same early frame, kept as the
// landing picture, made "rest" look as if it did not bring that picture back. A drawing that really keeps moving, or
// does not come back, does not pass here either.
import { resolveChrome } from "#shared/design-base/chrome.mjs";

const VIEWPORTS = [{ width: 1600, height: 800 }, { width: 375, height: 812 }];
const TOLERANCE = 6;
const GAP_MS = 250;
const AGREEMENTS = 3;
const LIMIT_MS = 6000;
/** The share of the plot that may differ once the landing option is chosen again: anti-aliasing, as in web.mjs. */
const RESTORED = 0.001;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Decoded in a blank page, never in the page under test. */
const pixelsApart = (darkroom, frames) =>
  darkroom.evaluate(
    async (urls, tolerance) => {
      const [a, b] = await Promise.all(
        urls.map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, img.width, img.height).data;
        }),
      );
      let apart = 0;
      for (let i = 0; i < a.length; i += 4) if ([0, 1, 2].some((c) => Math.abs(a[i + c] - b[i + c]) > tolerance)) apart++;
      return { apart, total: a.length / 4 };
    },
    frames.map((f) => `data:image/png;base64,${Buffer.from(f).toString("base64")}`),
    TOLERANCE,
  );

/** The frame the clip comes to rest on: three agreements running, under verify-web's own limit; null when it never does. */
async function frameAtRest(page, darkroom, clip, limitMs) {
  const stop = Date.now() + limitMs;
  let before = await page.screenshot({ clip });
  let agreed = 0;
  while (agreed < AGREEMENTS) {
    if (Date.now() > stop) return null;
    await sleep(GAP_MS);
    const after = await page.screenshot({ clip });
    const { apart, total } = await pixelsApart(darkroom, [before, after]);
    agreed = apart * 4 < total * 0.01 ? agreed + 1 : 0;
    before = after;
  }
  return before;
}

/**
 * True when the drawing comes to rest at both widths verify-web drives, and every control set to another option and
 * back brings the landing picture back. scripting false repeats it with the page's own script off.
 */
export async function pictureSettles(file, { limitMs = LIMIT_MS, scripting = true } = {}) {
  const { default: puppeteer } = await import("puppeteer-core");
  const browser = await puppeteer.launch({ headless: true, executablePath: resolveChrome() });
  try {
    const darkroom = await browser.newPage();
    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage();
      await page.setJavaScriptEnabled(scripting);
      await page.setViewport({ ...viewport, deviceScaleFactor: 1 });
      await page.goto(`file://${file}`, { waitUntil: "load" });
      // As verify-web does: CSS travel is taken to its end, so what still moves is the page's own drawing.
      await page.evaluate((css) => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: css })) && undefined, "*, *::before, *::after { animation-duration: .001s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition-duration: .001s !important; transition-delay: 0s !important; }");
      const clip = await page.evaluate(() => {
        const r = document.querySelector(".chart-plot")?.getBoundingClientRect();
        return r && r.width > 0 && r.height > 0 ? { x: Math.max(0, Math.floor(r.left)), y: Math.max(0, Math.floor(r.top)), width: Math.ceil(r.width), height: Math.ceil(r.height) } : null;
      });
      if (!clip) return false;
      const landing = await frameAtRest(page, darkroom, clip, limitMs);
      if (!landing) return false;
      const controls = await page.evaluate(() => document.querySelectorAll("fieldset").length);
      for (let n = 0; n < controls; n++) {
        const choose = (away) =>
          page.evaluate(
            (at, leave) => {
              const radios = [...document.querySelectorAll("fieldset")[at].querySelectorAll("input[type=radio]")];
              const home = radios.find((r) => r.defaultChecked) ?? radios[0];
              (leave ? radios.filter((r) => r !== home).at(-1) : home)?.click();
            },
            n,
            away,
          );
        await choose(true);
        if (!(await frameAtRest(page, darkroom, clip, limitMs))) return false;
        await choose(false);
        const back = await frameAtRest(page, darkroom, clip, limitMs);
        if (!back) return false;
        const { apart, total } = await pixelsApart(darkroom, [landing, back]);
        if (apart > Math.max(8, total * RESTORED)) return false;
      }
      await page.close();
    }
    return true;
  } finally {
    await browser.close();
  }
}
