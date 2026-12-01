import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { measureText } from "../../shared/chart-beat/render-still.mjs";
import {
  checkRenderDir,
  frameDefects,
  svgTextRuns,
  subjectShare,
} from "../eval/visual-checks.ts";

const frame = (body: string, w = 960, h = 540) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect x="0" y="0" width="${w}" height="${h}" fill="#FFFFFF"></rect>${body}</svg>`;
const text = (x: number, y: number, words: string, extra = "") =>
  `<text x="${x}" y="${y}" font-family="Open Sans" font-size="14" font-weight="700"${extra}>${words}</text>`;
const square = (key: string, x: number, y: number, side: number) =>
  `<g data-geo-key="${key}"><path d="M ${x} ${y} L ${x + side} ${y} L ${x + side} ${y + side} L ${x} ${y + side} Z"></path></g>`;

describe("frame checks on a still", () => {
  it("should name both strings when one region label is printed over another", () => {
    const svg = frame(
      text(400, 300, "Alagoas 2.1%") + text(404, 302, "Piauí 3.4%"),
    );
    const found = frameDefects(svg).filter((d) => d.kind === "collision");
    expect(found.map((d) => d.detail).join(" ")).toMatch(/Alagoas[\s\S]*Piauí/);
  });

  it("should flag a title that runs past the right edge as clipped", () => {
    const svg = frame(
      text(820, 60, "A title far too long for the frame it sits in"),
    );
    expect(frameDefects(svg).some((d) => d.kind === "clipped")).toBe(true);
  });

  it("should measure a run in the face it declares, not the default one", () => {
    const words = "Une région nettement plus large en serif";
    const style = { fontSize: 30, fontWeight: 400 };
    const sans = measureText(words, { ...style, fontFamily: "Open Sans" });
    const serif = measureText(words, { ...style, fontFamily: "Libre Baskerville" });
    expect(serif).toBeGreaterThan(sans + 20);
    const width = 960;
    const x = width - (sans + serif) / 2;
    const svg = frame(
      `<text x="${x}" y="200" font-family="&quot;Libre Baskerville&quot;, Georgia, serif" font-size="30" font-weight="400">${words}</text>`,
      width,
    );
    expect(frameDefects(svg).some((d) => d.kind === "clipped")).toBe(true);
  });

  it("should find no defect in a clean frame", () => {
    const svg = frame(
      text(52, 60, "ENERGY · ASIA") +
        text(52, 120, "A short title") +
        text(600, 300, "Laos 10%"),
    );
    expect(frameDefects(svg)).toEqual([]);
  });

  it("should measure a rotated run in its rotated box rather than skip it", () => {
    const rotated = `<g transform="translate(20 300)"><text x="0" y="0" font-family="Open Sans" font-size="14" transform="rotate(-90)">An axis title rotated up the side of the chart</text></g>`;
    const runs = svgTextRuns(frame(rotated))[0];
    expect(runs).toHaveLength(1);
    const box = runs[0];
    expect(box.bottom - box.top).toBeGreaterThan(box.right - box.left);
  });

  it("should flag a rotated run that leaves the top of the frame", () => {
    const rotated = `<text x="0" y="0" font-family="Open Sans" font-size="14" transform="translate(20 120) rotate(-90)">An axis title rotated up the side of the chart</text>`;
    expect(frameDefects(frame(rotated)).some((d) => d.kind === "clipped")).toBe(
      true,
    );
  });

  it("should skip a run its group hides", () => {
    const svg = frame(
      `<g opacity="0">${text(400, 300, "Alagoas 2.1%")}</g>${text(404, 302, "Piauí 3.4%")}`,
    );
    expect(frameDefects(svg)).toEqual([]);
  });

  it("should measure every shot of a video's frames file as its own frame", () => {
    const shot = (body: string) => frame(body, 1920, 1080);
    const frames = `<svg xmlns="http://www.w3.org/2000/svg"><text>words</text>${shot(text(100, 100, "Fine"))}${shot(text(1900, 100, "Runs off the edge"))}</svg>`;
    const found = frameDefects(frames);
    expect(found.map((d) => d.kind)).toEqual(["clipped"]);
  });
});

describe("empty frame on a map still", () => {
  const band = (body: string) =>
    frame(
      `<defs><clipPath id="geo-band"><rect x="100" y="100" width="800" height="400"></rect></clipPath></defs><g clip-path="url(#geo-band)"><g data-geo-band="choropleth">${body}</g></g>`,
    );

  it("should read a subject drawn small in a wide camera as mostly empty", () => {
    const share = subjectShare(
      band(square("A", 450, 250, 60) + square("B", 520, 250, 60)),
    );
    expect(share).toBeLessThan(0.1);
    expect(
      frameDefects(band(square("A", 450, 250, 60))).some(
        (d) => d.kind === "empty-frame",
      ),
    ).toBe(true);
  });

  it("should not flag a regional map fitted to its band", () => {
    const fitted = square("A", 120, 110, 380) + square("B", 500, 110, 380);
    expect(subjectShare(band(fitted))).toBeGreaterThan(0.6);
    expect(frameDefects(band(fitted))).toEqual([]);
  });

  // sealed5 cc-latam-map (12B, web): Mexico to Tierra del Fuego filled the plot's height and still painted 9 % of a
  // 2.4:1 band; the rest was the Pacific and the Atlantic, which no camera removes. The share is read against the
  // largest box of the subject's own shape the band holds, so a tall subject fitted to a wide frame is not empty.
  it("should not flag a tall subject that fills a wide band's height", () => {
    const tall = square("A", 450, 110, 90) + square("B", 450, 200, 90) + square("C", 450, 290, 90) + square("D", 450, 380, 90);
    expect(subjectShare(band(tall))).toBeGreaterThan(0.6);
    expect(frameDefects(band(tall))).toEqual([]);
  });

  it("should still flag a tall subject drawn at half the band's height", () => {
    const short = square("A", 450, 200, 45) + square("B", 450, 245, 45) + square("C", 450, 290, 45) + square("D", 450, 335, 45);
    expect(frameDefects(band(short)).some((d) => d.kind === "empty-frame")).toBe(true);
  });

  it("should give no share for a still that draws no region", () => {
    expect(subjectShare(frame(text(52, 60, "A chart")))).toBeNull();
  });
});

describe("a beat's render folder", () => {
  it("should record a beat with no render as a defect, never a pass", async () => {
    const dir = mkdtempSync(join(tmpdir(), "visual-checks-"));
    mkdirSync(join(dir, "1"));
    const found = await checkRenderDir(join(dir, "1"));
    expect(found.map((d) => d.kind)).toEqual(["no-render"]);
  });

  it("should read the still when the folder holds one", async () => {
    const dir = mkdtempSync(join(tmpdir(), "visual-checks-"));
    writeFileSync(
      join(dir, "label.svg"),
      frame(text(400, 300, "Alagoas 2.1%") + text(404, 302, "Piauí 3.4%")),
    );
    const found = await checkRenderDir(dir);
    expect(found.map((d) => d.kind)).toEqual(["collision"]);
  });
});

describe("a web map page", () => {
  const page = (marks: string) =>
    `<!doctype html><html><body style="margin:0"><svg class="chart" viewBox="0 0 900 400" preserveAspectRatio="xMidYMid meet" style="width:100vw;height:100vh"><g data-geo-borders="1"></g>${marks}</svg></body></html>`;
  const mark = (x: number, y: number, side: number) =>
    `<path data-mark="p0-c1" d="M ${x} ${y} L ${x + side} ${y} L ${x + side} ${y + side} L ${x} ${y + side} Z"></path>`;

  it("should read a web map whose marks fill a sliver of the band as an empty frame", async () => {
    const dir = mkdtempSync(join(tmpdir(), "visual-checks-"));
    writeFileSync(join(dir, "map.html"), page(mark(420, 180, 40)));
    const found = await checkRenderDir(dir);
    expect(found.filter((d) => d.kind === "empty-frame").map((d) => d.where)).toEqual(["desktop", "phone"]);
  }, 60000);

  it("should pass a web map whose marks fill the band", async () => {
    const dir = mkdtempSync(join(tmpdir(), "visual-checks-"));
    writeFileSync(join(dir, "map.html"), page(mark(0, 0, 400) + mark(450, 0, 400)));
    expect(await checkRenderDir(dir)).toEqual([]);
  }, 60000);
});
