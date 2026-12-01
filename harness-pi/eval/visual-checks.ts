/**
 * Frame checks on the delivered render: words printed through each other, words cut by the frame,
 * and a map camera that leaves most of its band empty.
 *
 * A still is measured in Bun with resvg and the face each `<text>` declares, the same font files the
 * render drew with. `assertNoOverlappingText` measures every run in the default family and skips
 * transformed runs; both blind spots let a serif title or a rotated axis title through.
 * A web or scrolly page is measured in Chrome, from the DOM, at each card a reader can stop on.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { measureText } from "../../shared/chart-beat/render-still.mjs";
import {
  accentDefects,
  gapDefects,
  pageSubjectDefects,
  type SubjectContext,
  stillRegions,
  unmarkedDefects,
} from "./semantic-checks.ts";

export type VisualDefect = {
  kind:
    | "collision"
    | "clipped"
    | "empty-frame"
    | "no-render"
    | "accent-off-subject"
    | "gap-drawn"
    | "subject-unmarked";
  detail: string;
  where?: string;
};

export type TextRun = {
  words: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  layer?: string;
  fill?: string;
};

/** Above this share of the smaller run, two runs read as printed through each other (the guard's own bar). */
export const OVERLAP = 0.5;
/** A map whose drawn subject covers less of its band than this reads as a camera left mostly empty. */
export const EMPTY_FRAME = 0.12;
/** Below this, the subject spans less of the band than its own shape lets it (1 = touching the band's edges). */
export const FRAME_FIT = 0.6;

export type FrameFill = { share: number; fit: number };

/**
 * How well a subject fills its map band, read against the largest box of the subject's own shape the band holds — so
 * a tall continent fitted to a wide frame is not empty for the ocean beside it. sealed5 cc-latam-map (12B, web): Mexico
 * to Tierra del Fuego filled the plot's height and painted 9 % of a 2.4:1 band, the rest being the Pacific and the
 * Atlantic. `fit` is the subject's span over the span it could take; `share` the painted part of that largest box,
 * which stays low when a far outlier stretches the camera over empty sea.
 */
export function frameFill(painted: number, bbox: Box | null, band: Box): FrameFill | null {
  if (!bbox || !(painted > 0)) return null;
  const [bw, bh] = [band.right - band.left, band.bottom - band.top];
  const [sw, sh] = [bbox.right - bbox.left, bbox.bottom - bbox.top];
  if (!(bw > 0 && bh > 0 && sw > 0 && sh > 0)) return null;
  const k = Math.min(bw / sw, bh / sh);
  return { share: Math.min(1, painted / (sw * sh * k * k)), fit: Math.min(1, 1 / k) };
}

/** The bounding box of rings, or null when they draw nothing. */
const ringsBox = (rings: number[][][]): Box | null => {
  const pts = rings.flat();
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
};
const SLACK = 1;

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Matrix, x: number, y: number): [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

export function parseTransform(value: string | undefined): Matrix {
  let m = IDENTITY;
  if (!value) return m;
  for (const [, name, args] of value.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = args
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    let n: Matrix = IDENTITY;
    if (name === "translate") n = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0];
    else if (name === "scale") n = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0];
    else if (name === "matrix" && a.length === 6) n = a as Matrix;
    else if (name === "rotate") {
      const r = ((a[0] ?? 0) * Math.PI) / 180;
      const [cx, cy] = [a[1] ?? 0, a[2] ?? 0];
      n = multiply(
        multiply(
          [1, 0, 0, 1, cx, cy],
          [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0],
        ),
        [1, 0, 0, 1, -cx, -cy],
      );
    }
    m = multiply(m, n);
  }
  return m;
}

const attr = (attrs: string, name: string) =>
  new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1];
const unescape = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(Number.parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** The face a stack asks for first: what resvg is handed and what the render drew with. */
export function firstFamily(stack: string | undefined): string | undefined {
  const first = unescape(stack ?? "")
    .split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");
  return first || undefined;
}

type Context = {
  m: Matrix;
  opacity: number;
  hidden: boolean;
  family?: string;
  size?: number;
  weight?: number;
  style?: string;
  anchor?: string;
  baseline?: string;
  spacing?: number;
  geoKey?: string;
  geoName?: string;
  fill?: string;
  clip?: string;
};

export type Frame = {
  width: number;
  height: number;
  runs: TextRun[];
  regions: number[][][];
  keyed: { key: string; name?: string; ring: number[][] }[];
  clips: Map<string, Box>;
  band?: Box;
};
export type Box = { left: number; top: number; right: number; bottom: number };

function inherit(parent: Context, attrs: string): Context {
  const own = attr(attrs, "transform");
  const style = attr(attrs, "style") ?? "";
  const opacity = Number(
    attr(attrs, "opacity") ?? /opacity\s*:\s*([\d.]+)/.exec(style)?.[1] ?? 1,
  );
  const size = attr(attrs, "font-size");
  const weight = attr(attrs, "font-weight");
  const spacing = attr(attrs, "letter-spacing");
  return {
    m: own ? multiply(parent.m, parseTransform(own)) : parent.m,
    opacity: parent.opacity * (Number.isFinite(opacity) ? opacity : 1),
    hidden:
      parent.hidden ||
      attr(attrs, "display") === "none" ||
      attr(attrs, "visibility") === "hidden" ||
      /display\s*:\s*none/.test(style),
    family: attr(attrs, "font-family") ?? parent.family,
    size: size ? Number.parseFloat(size) : parent.size,
    weight: weight
      ? Number(weight) || (weight === "bold" ? 700 : 400)
      : parent.weight,
    style: attr(attrs, "font-style") ?? parent.style,
    anchor: attr(attrs, "text-anchor") ?? parent.anchor,
    baseline: attr(attrs, "dominant-baseline") ?? parent.baseline,
    spacing: spacing ? Number.parseFloat(spacing) : parent.spacing,
    geoKey: attr(attrs, "data-geo-key") ?? parent.geoKey,
    geoName: attr(attrs, "data-geo-key")
      ? attr(attrs, "data-geo-name")
      : parent.geoName,
    fill: attr(attrs, "fill") ?? /(?:^|;)\s*fill\s*:\s*([^;]+)/.exec(style)?.[1]?.trim() ?? parent.fill,
    clip:
      /url\(#([^)]+)\)/.exec(attr(attrs, "clip-path") ?? "")?.[1] ??
      parent.clip,
  };
}

function runBox(ctx: Context, x: number, y: number, words: string): TextRun {
  const fontSize = ctx.size ?? 16;
  const style = ctx.style === "italic" ? "italic" : "normal";
  const drawn =
    measureText(words, {
      fontSize,
      fontWeight: ctx.weight ?? 400,
      fontFamily: firstFamily(ctx.family),
      fontStyle: style,
    }) +
    (ctx.spacing ?? 0) * Math.max(0, [...words].length - 1);
  const left =
    ctx.anchor === "middle"
      ? x - drawn / 2
      : ctx.anchor === "end"
        ? x - drawn
        : x;
  const centred = ctx.baseline === "middle" || ctx.baseline === "central";
  const top = centred ? y - fontSize * 0.5 : y - fontSize * 0.75;
  const bottom = centred ? y + fontSize * 0.5 : y + fontSize * 0.25;
  const corners = [
    apply(ctx.m, left, top),
    apply(ctx.m, left + drawn, top),
    apply(ctx.m, left, bottom),
    apply(ctx.m, left + drawn, bottom),
  ];
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return {
    words,
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
    fill: ctx.fill,
  };
}

/** The rings a path draws, as absolute points (M/L/H/V/C/Q/Z, relative forms included). */
export function pathRings(d: string): number[][][] {
  const rings: number[][][] = [];
  let ring: number[][] = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  for (const [, cmd, body] of d.matchAll(
    /([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g,
  )) {
    const n = (body.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") {
      if (ring.length) rings.push(ring);
      ring = [];
      [x, y] = [sx, sy];
      continue;
    }
    const step =
      { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 }[C] ?? 2;
    for (let i = 0; i + step <= n.length; i += step) {
      if (C === "H") x = rel ? x + n[i] : n[i];
      else if (C === "V") y = rel ? y + n[i] : n[i];
      else {
        const nx = n[i + step - 2];
        const ny = n[i + step - 1];
        [x, y] = rel ? [x + nx, y + ny] : [nx, ny];
      }
      if (C === "M" && i === 0) {
        if (ring.length) rings.push(ring);
        ring = [];
        [sx, sy] = [x, y];
      }
      ring.push([x, y]);
    }
  }
  if (ring.length) rings.push(ring);
  return rings;
}

export const ringArea = (ring: number[][]) => {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
};

export const clipRing = (ring: number[][], box: Box): number[][] => {
  // Sutherland–Hodgman against an axis-aligned box: only the part of a region inside the band is painted.
  const edges: Array<
    [(p: number[]) => boolean, (a: number[], b: number[]) => number[]]
  > = [
    [
      (p) => p[0] >= box.left,
      (a, b) => {
        const t = (box.left - a[0]) / (b[0] - a[0]);
        return [box.left, a[1] + t * (b[1] - a[1])];
      },
    ],
    [
      (p) => p[0] <= box.right,
      (a, b) => {
        const t = (box.right - a[0]) / (b[0] - a[0]);
        return [box.right, a[1] + t * (b[1] - a[1])];
      },
    ],
    [
      (p) => p[1] >= box.top,
      (a, b) => {
        const t = (box.top - a[1]) / (b[1] - a[1]);
        return [a[0] + t * (b[0] - a[0]), box.top];
      },
    ],
    [
      (p) => p[1] <= box.bottom,
      (a, b) => {
        const t = (box.bottom - a[1]) / (b[1] - a[1]);
        return [a[0] + t * (b[0] - a[0]), box.bottom];
      },
    ],
  ];
  let out = ring;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
};

/** Every frame an SVG file holds: one for a still, one per shot for a video's frames file. */
export function readFrames(svg: string): Frame[] {
  const frames: Frame[] = [];
  const stack: Array<{ tag: string; ctx: Context; frame?: Frame }> = [];
  let current: Frame | undefined;
  let ctx: Context = { m: IDENTITY, opacity: 1, hidden: false };
  let inDefs = 0;
  let clipId: string | undefined;
  const tags = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = tags.exec(svg))) {
    const [whole, closing, tag, attrs, selfClosing] = m;
    if (closing) {
      while (stack.length) {
        const top = stack.pop()!;
        ctx = stack.length
          ? stack[stack.length - 1].ctx
          : { m: IDENTITY, opacity: 1, hidden: false };
        if (top.frame)
          current = [...stack].reverse().find((s) => s.frame)?.frame;
        if (top.tag === "defs") inDefs -= 1;
        if (top.tag === "clipPath") clipId = undefined;
        if (top.tag === tag) break;
      }
      continue;
    }
    const own = inherit(ctx, attrs);
    if (tag === "svg") {
      const width = Number.parseFloat(attr(attrs, "width") ?? "");
      const height = Number.parseFloat(attr(attrs, "height") ?? "");
      const nested = Number.isFinite(width) && Number.isFinite(height);
      const frame = nested
        ? { width, height, runs: [], regions: [], keyed: [], clips: new Map() }
        : undefined;
      if (frame) {
        frames.push(frame);
        current = frame;
      }
      if (!selfClosing)
        stack.push({ tag, ctx: nested ? { ...own, m: IDENTITY } : own, frame });
      ctx = stack[stack.length - 1]?.ctx ?? ctx;
      continue;
    }
    if (tag === "defs") inDefs += 1;
    if (tag === "clipPath") clipId = attr(attrs, "id");
    if (tag === "rect" && clipId && current) {
      const [x, y, w, h] = ["x", "y", "width", "height"].map((k) =>
        Number.parseFloat(attr(attrs, k) ?? "0"),
      );
      current.clips.set(clipId, {
        left: x,
        top: y,
        right: x + w,
        bottom: y + h,
      });
    }
    if (
      current &&
      !inDefs &&
      own.clip &&
      !current.band &&
      attr(attrs, "clip-path")
    )
      current.band = current.clips.get(own.clip);
    if (
      tag === "path" &&
      current &&
      !inDefs &&
      own.geoKey &&
      !own.hidden &&
      own.opacity > 0.05
    ) {
      for (const ring of pathRings(attr(attrs, "d") ?? "")) {
        const drawn = ring.map(([x, y]) => apply(own.m, x, y));
        current.regions.push(drawn);
        current.keyed.push({ key: own.geoKey, name: own.geoName, ring: drawn });
      }
    }
    if (tag === "text" && !selfClosing) {
      const end = svg.indexOf("</text>", tags.lastIndex);
      const inner = svg.slice(tags.lastIndex, end < 0 ? undefined : end);
      tags.lastIndex = end < 0 ? svg.length : end + "</text>".length;
      if (!current || inDefs || own.hidden || own.opacity <= 0.05) continue;
      const x = Number.parseFloat(attr(attrs, "x") ?? "");
      const y = Number.parseFloat(attr(attrs, "y") ?? "");
      const pieces = [
        ...inner.matchAll(/<tspan\b([^>]*)>([\s\S]*?)<\/tspan>/g),
      ];
      const placed = pieces.filter(
        (p) => attr(p[1], "x") !== undefined && attr(p[1], "y") !== undefined,
      );
      if (placed.length) {
        for (const p of placed) {
          const words = unescape(p[2].replace(/<[^>]*>/g, "")).trim();
          const sub = inherit(own, p[1]);
          if (words && !sub.hidden && sub.opacity > 0.05)
            current.runs.push(
              runBox(
                sub,
                Number.parseFloat(attr(p[1], "x")!),
                Number.parseFloat(attr(p[1], "y")!),
                words,
              ),
            );
        }
        continue;
      }
      const words = unescape(inner.replace(/<[^>]*>/g, "")).trim();
      if (words && Number.isFinite(x) && Number.isFinite(y))
        current.runs.push(runBox(own, x, y, words));
      continue;
    }
    if (!selfClosing && whole) stack.push({ tag, ctx: own });
    ctx = stack[stack.length - 1]?.ctx ?? ctx;
  }
  return frames;
}

/** The text runs of each frame in an SVG file, in frame coordinates. */
export function svgTextRuns(svg: string): TextRun[][] {
  return readFrames(svg).map((f) => f.runs);
}

/** Share of the map band the subject's regions paint, or null when the still draws no region. */
export function subjectShare(svg: string): number | null {
  return subjectFill(svg)?.share ?? null;
}

/** How the subject's regions fill the map band (frameFill), or null when the still draws no region. */
export function subjectFill(svg: string): FrameFill | null {
  const frame = readFrames(svg).find((f) => f.regions.length);
  if (!frame) return null;
  const band = frame.band ?? {
    left: 0,
    top: 0,
    right: frame.width,
    bottom: frame.height,
  };
  const clippedRings = frame.regions.map((ring) => clipRing(ring, band)).filter((r) => r.length);
  const painted = clippedRings.reduce((sum, ring) => sum + ringArea(ring), 0);
  return frameFill(painted, ringsBox(clippedRings), band);
}

export function collisions(runs: TextRun[], where?: string): VisualDefect[] {
  const found: VisualDefect[] = [];
  for (let i = 0; i < runs.length; i++)
    for (let j = i + 1; j < runs.length; j++) {
      const a = runs[i];
      const b = runs[j];
      if ((a.layer ?? "") !== (b.layer ?? "")) continue;
      // One run haloed: the same words at the same place, drawn twice.
      if (
        a.words === b.words &&
        Math.abs(a.left - b.left) < 1 &&
        Math.abs(a.top - b.top) < 1
      )
        continue;
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (across <= 0 || down <= 0) continue;
      const share = Math.min(
        across / Math.min(a.right - a.left, b.right - b.left),
        down / Math.min(a.bottom - a.top, b.bottom - b.top),
      );
      if (share > OVERLAP)
        found.push({
          kind: "collision",
          detail: `"${a.words.slice(0, 40)}" and "${b.words.slice(0, 40)}" share ${Math.round(share * 100)}% of the smaller run`,
          where,
        });
    }
  return found;
}

export function clipped(
  runs: TextRun[],
  box: Box,
  where?: string,
): VisualDefect[] {
  return runs
    .filter(
      (r) =>
        r.left < box.left - SLACK ||
        r.right > box.right + SLACK ||
        r.top < box.top - SLACK ||
        r.bottom > box.bottom + SLACK,
    )
    .map((r) => ({
      kind: "clipped" as const,
      detail: `"${r.words.slice(0, 40)}" runs ${Math.round(r.left)}–${Math.round(r.right)} × ${Math.round(r.top)}–${Math.round(r.bottom)} in a ${Math.round(box.right - box.left)}×${Math.round(box.bottom - box.top)} frame`,
      where,
    }));
}

const emptyFrame = (fill: FrameFill | null, where?: string): VisualDefect[] =>
  fill === null
    ? []
    : fill.fit < FRAME_FIT
      ? [
          {
            kind: "empty-frame",
            detail: `the subject spans ${Math.round(fill.fit * 100)}% of what the map band lets it (floor ${Math.round(FRAME_FIT * 100)}%)`,
            where,
          },
        ]
      : fill.share < EMPTY_FRAME
        ? [
            {
              kind: "empty-frame",
              detail: `the subject paints ${Math.round(fill.share * 100)}% of the largest box of its shape the band holds (floor ${Math.round(EMPTY_FRAME * 100)}%)`,
              where,
            },
          ]
        : [];

/** Collision, clipping and empty-frame defects of an SVG still, or of every shot of a frames file. */
export function frameDefects(svg: string, where?: string): VisualDefect[] {
  const frames = readFrames(svg);
  const found: VisualDefect[] = [];
  frames.forEach((f, i) => {
    const at =
      frames.length > 1 ? `${where ? `${where} ` : ""}shot ${i + 1}` : where;
    found.push(
      ...collisions(f.runs, at),
      ...clipped(
        f.runs,
        { left: 0, top: 0, right: f.width, bottom: f.height },
        at,
      ),
    );
  });
  found.push(...emptyFrame(subjectFill(svg), where));
  return found;
}

export const DESKTOP = { width: 1600, height: 900 };
export const PHONE = { width: 375, height: 812 };

function resolveChrome(): string {
  const candidates: string[] = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  const cache = join(homedir(), ".cache/puppeteer/chrome");
  if (existsSync(cache))
    for (const build of readdirSync(cache).sort().reverse())
      candidates.push(
        join(
          cache,
          build,
          "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        ),
        join(
          cache,
          build,
          "chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        ),
        join(cache, build, "chrome-linux64/chrome"),
      );
  candidates.push(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  );
  const found = candidates.find((p) => existsSync(p));
  if (!found)
    throw new Error(
      `no Chrome to measure with. Looked in:\n  ${candidates.join("\n  ")}`,
    );
  return found;
}

export type Region = { key?: string; name?: string; area: number };

export type PageReading = {
  runs: TextRun[];
  clippedRuns: TextRun[];
  viewport: Box;
  /** How the subject fills the band (frameFill's inputs, read in the page). */
  fill: { painted: number; bbox: Box | null; band: Box } | null;
  regions: Region[];
  mapWords: string[];
};

/**
 * Runs inside the page: every visible run of words with its box and layer (a travelling card is
 * its own layer, painted opaque over the graphic), the runs cut by the viewport or by their own
 * SVG, and the share of the map band the subject's regions paint.
 */
function readPage(): PageReading {
  const visible = (el: Element) => {
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (
        s.display === "none" ||
        s.visibility === "hidden" ||
        Number(s.opacity) <= 0.05
      )
        return false;
    }
    return true;
  };
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const layerOf = (el: Element) => {
    const panel = el.closest(".step-panel");
    return panel
      ? `card ${[...document.querySelectorAll(".step-panel")].indexOf(panel) + 1}`
      : "page";
  };
  const onScreen = (r: DOMRect) =>
    r.bottom > 0 && r.top < vh && r.width > 1 && r.height > 1;
  const runs: TextRun[] = [];
  const clippedRuns: TextRun[] = [];
  for (const t of document.querySelectorAll("svg text")) {
    const words = (t.textContent ?? "").trim();
    const r = t.getBoundingClientRect();
    if (!words || !onScreen(r) || !visible(t)) continue;
    const run = {
      words,
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      layer: layerOf(t),
      fill: getComputedStyle(t).fill,
    };
    runs.push(run);
    const owner = (t as SVGElement).ownerSVGElement?.getBoundingClientRect();
    if (
      owner &&
      (r.left < owner.left - 1 ||
        r.right > owner.right + 1 ||
        r.left < -1 ||
        r.right > vw + 1)
    )
      clippedRuns.push(run);
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    const words = (n.textContent ?? "").trim();
    if (
      !el ||
      !words ||
      el.closest("svg, script, style, noscript") ||
      !visible(el)
    )
      continue;
    const s = getComputedStyle(el);
    if (
      s.position === "absolute" &&
      (s.clip !== "auto" || s.clipPath !== "none") &&
      el.getBoundingClientRect().width <= 1
    )
      continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (!onScreen(r)) continue;
      const run = {
        words,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        layer: layerOf(el),
      };
      runs.push(run);
      if (r.left < -1 || r.right > vw + 1) clippedRuns.push(run);
    }
  }
  let fill: PageReading["fill"] = null;
  const regions: Region[] = [];
  const mapWords: string[] = [];
  // A baked map keys its regions; a web map draws them as marks inside an svg that carries borders.
  const REGIONS = "[data-geo-key], path[data-mark]";
  const map = [...document.querySelectorAll("svg")].find(
    (s) => (s.querySelector("[data-geo-key]") || s.querySelector("[data-geo-borders]")) && visible(s),
  );
  if (map) {
    const box = map.getBoundingClientRect();
    const vb = map.viewBox.baseVal;
    const scale =
      vb && vb.width
        ? Math.min(box.width / vb.width, box.height / vb.height)
        : 1;
    const w = vb && vb.width ? vb.width * scale : box.width;
    const h = vb && vb.height ? vb.height * scale : box.height;
    const band = {
      left: Math.max(0, box.left + (box.width - w) / 2),
      top: Math.max(0, box.top + (box.height - h) / 2),
      right: Math.min(vw, box.left + (box.width + w) / 2),
      bottom: Math.min(vh, box.top + (box.height + h) / 2),
    };
    const rings = (
      window as unknown as { __pathRings: (d: string) => number[][][] }
    ).__pathRings;
    const clip = (
      window as unknown as { __clipRing: (r: number[][], b: Box) => number[][] }
    ).__clipRing;
    const area = (
      window as unknown as { __ringArea: (r: number[][]) => number }
    ).__ringArea;
    // A web map names a mark only on its hit target: data-mark-ref="p1-c26" carries "District of Columbia · …".
    const named = new Map<string, string>();
    for (const ref of map.querySelectorAll("[data-mark-ref][data-detail]")) {
      const k = (ref.getAttribute("data-mark-ref") ?? "").replace(/^p\d+-/, "");
      if (!named.has(k))
        named.set(k, (ref.getAttribute("data-detail") ?? "").split(" · ")[0]);
    }
    const viewport = { left: 0, top: 0, right: vw, bottom: vh };
    let painted = 0;
    let bbox: Box | null = null;
    for (const region of map.querySelectorAll(REGIONS)) {
      if (!visible(region)) continue;
      const mark = region.getAttribute("data-mark");
      const own: Region = {
        key: region.getAttribute("data-geo-key") ?? mark ?? undefined,
        name:
          region.getAttribute("data-geo-name") ??
          (mark ? named.get(mark.replace(/^p\d+-/, "")) : undefined),
        area: 0,
      };
      regions.push(own);
      const paths = region.matches("path")
        ? [region]
        : [...region.querySelectorAll("path")];
      for (const p of paths as SVGPathElement[]) {
        const ctm = p.getScreenCTM();
        if (!ctm || !visible(p)) continue;
        for (const ring of rings(p.getAttribute("d") ?? "")) {
          const drawn = ring.map(([x, y]) => [
            ctm.a * x + ctm.c * y + ctm.e,
            ctm.b * x + ctm.d * y + ctm.f,
          ]);
          const kept = clip(drawn, band);
          painted += area(kept);
          for (const [x, y] of kept)
            bbox = bbox
              ? { left: Math.min(bbox.left, x), top: Math.min(bbox.top, y), right: Math.max(bbox.right, x), bottom: Math.max(bbox.bottom, y) }
              : { left: x, top: y, right: x, bottom: y };
          own.area += area(clip(drawn, viewport));
        }
      }
    }
    fill = { painted, bbox, band };
    // A web map sets its labels as HTML over the svg (span.geo-word), so read every run over the band.
    for (const r of runs)
      if (r.right > band.left && r.left < band.right && r.bottom > band.top && r.top < band.bottom)
        mapWords.push(r.words);
  }
  return {
    runs,
    clippedRuns,
    viewport: { left: 0, top: 0, right: vw, bottom: vh },
    fill,
    regions,
    mapWords,
  };
}

/** Moves a scrolly to card i the way its own screenshots do, and waits for the picture to settle. */
async function settleOn(i: number) {
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  await document.fonts.ready;
  const port = document.querySelector(".scrolly-steps") as HTMLElement | null;
  const panels = [...document.querySelectorAll(".step-panel")];
  if (!port || !panels[i]) return;
  const p = panels[i].getBoundingClientRect();
  const lane = port.getBoundingClientRect();
  const want =
    port.scrollTop + (p.top + p.height / 2) - (lane.top + lane.height / 2);
  port.scrollTop = Math.max(
    0,
    Math.min(port.scrollHeight - port.clientHeight, want),
  );
  const root = document.querySelector(".scrolly");
  const visual = document.querySelector(
    '[data-reveal="visual"]',
  ) as HTMLElement | null;
  for (let k = 0; k < 180; k++) {
    await frame();
    const progress = Number(root?.getAttribute("data-progress"));
    const position = visual ? Number(visual.dataset.position) : progress;
    if (
      k > 10 &&
      (!Number.isFinite(progress) || Math.abs(position - progress) < 0.001)
    )
      break;
  }
  // Labels fade in over CSS transitions after the position settles.
  await new Promise((r) => setTimeout(r, 700));
}

export type PageShot = { viewport: "desktop" | "phone"; where: string; read: PageReading };

/** What a reader sees on a web or scrolly page at each card they can stop on, at desktop then phone width. */
export async function pageShots(file: string): Promise<PageShot[]> {
  const { default: puppeteer } = await import("puppeteer-core");
  const browser = await puppeteer.launch({
    executablePath: resolveChrome(),
    headless: true,
    args: ["--allow-file-access-from-files", "--font-render-hinting=none"],
  });
  const shots: PageShot[] = [];
  try {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(
      `window.__pathRings = ${pathRings.toString()}; window.__ringArea = ${ringArea.toString()}; window.__clipRing = ${clipRing.toString()};`,
    );
    for (const [name, size] of [
      ["desktop", DESKTOP],
      ["phone", PHONE],
    ] as const) {
      await page.setViewport(size);
      await page.goto(`file://${file}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const cards = await page.evaluate(
        () => document.querySelectorAll(".step-panel").length,
      );
      for (let i = 0; i < Math.max(1, cards); i++) {
        if (cards) await page.evaluate(settleOn, i);
        else await new Promise((r) => setTimeout(r, 700));
        const where = cards ? `${name} card ${i + 1}` : name;
        shots.push({ viewport: name, where, read: await page.evaluate(readPage) });
      }
    }
  } finally {
    await browser.close();
  }
  return shots;
}

function shotDefects(shots: PageShot[]): VisualDefect[] {
  return shots.flatMap(({ where, read }) => [
    ...collisions(read.runs, where),
    ...read.clippedRuns.map((r) => ({
      kind: "clipped" as const,
      detail: `"${r.words.slice(0, 40)}" runs ${Math.round(r.left)}–${Math.round(r.right)} past its frame`,
      where,
    })),
    ...emptyFrame(read.fill && frameFill(read.fill.painted, read.fill.bbox, read.fill.band), where),
  ]);
}

/** Collision, clipping and empty-frame defects of a web or scrolly page, at desktop then phone width. */
export async function pageDefects(file: string): Promise<VisualDefect[]> {
  return shotDefects(await pageShots(file));
}

const RENDERED = /\.(svg|html|png|mp4)$/;
const KEPT = /-props\.json$/;

/**
 * The frame checks for one beat's render folder: the page when it delivered one, else the still,
 * else the video's frames file. A folder that holds no render at all is a defect, not a pass.
 */
export async function checkRenderDir(
  dir: string,
  subject?: SubjectContext,
): Promise<VisualDefect[]> {
  const files = existsSync(dir)
    ? readdirSync(dir).filter(
        (f) => (RENDERED.test(f) || KEPT.test(f)) && statSync(join(dir, f)).size > 0,
      )
    : [];
  if (!files.some((f) => RENDERED.test(f)))
    return [{ kind: "no-render", detail: `${dir} holds no render` }];
  const newest = (pick: (f: string) => boolean) =>
    files
      .filter(pick)
      .sort(
        (a, b) =>
          statSync(join(dir, b)).mtimeMs - statSync(join(dir, a)).mtimeMs,
      )[0];
  const html = newest((f) => f.endsWith(".html"));
  if (html) {
    const shots = await pageShots(join(dir, html));
    return [...shotDefects(shots), ...(subject ? pageSubjectDefects(shots, subject) : [])];
  }
  const still =
    newest((f) => f.endsWith(".svg") && !f.endsWith("-frames.svg")) ??
    newest((f) => f.endsWith("-frames.svg"));
  if (!still) return [];
  const svg = readFileSync(join(dir, still), "utf8");
  const found = frameDefects(svg, still);
  if (!subject) return found;
  const read = stillRegions(svg);
  const props = newest((f) => f.endsWith("-props.json"));
  return [
    ...found,
    ...accentDefects(svg, subject, still),
    ...unmarkedDefects(read.regions, read.mapWords, subject, still),
    ...(props && still.endsWith("-frames.svg")
      ? gapDefects(JSON.parse(readFileSync(join(dir, props), "utf8")), subject.table, still)
      : []),
  ];
}

if (import.meta.main) {
  for (const dir of process.argv.slice(2)) {
    const found = await checkRenderDir(dir);
    console.log(`${dir}: ${found.length} defect(s)`);
    for (const d of found)
      console.log(`  ${d.kind}${d.where ? ` [${d.where}]` : ""}: ${d.detail}`);
  }
}
