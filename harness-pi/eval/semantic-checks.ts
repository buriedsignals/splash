/**
 * Checks that read what the picture SAYS against the story: the accent carried by a place that is not
 * the subject (sealed5 Indonesia: World in teal, Indonesia grey), a month the data leaves empty drawn
 * as a value (sealed5 Nevada: October 2025 plunges to 0), and a named subject a map draws too small
 * to find and never marks (sealed5 US states: the District of Columbia).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { placesNamed, valuesAt } from "../src/figure-attribution.ts";
import {
  type Box,
  clipRing,
  type PageShot,
  readFrames,
  type Region,
  ringArea,
  type TextRun,
  type VisualDefect,
} from "./visual-checks.ts";

type Table = { columns?: { name: string; type?: string }[]; rows?: unknown[] };

export type SubjectContext = {
  /** The places the story is about, as written (STORYBOARD.md `subject:`). */
  places: string[];
  table: Table;
  /** PALETTE.md's accent; the drawn hex may drift a step from it. */
  accent: string;
};

/** Below this many screen pixels (a 20 × 20 square) a region is not something a reader finds unaided. */
export const MIN_SUBJECT_AREA = 400;
/** RGB distance within which a drawn colour is the palette's accent (#0b7873 against #0B7A75 is 3). */
const ACCENT_NEAR = 16;

const rgb = (colour: string | undefined): number[] | null => {
  if (!colour) return null;
  const hex = /^#([0-9a-f]{6})$/i.exec(colour.trim());
  if (hex)
    return [0, 2, 4].map((i) => Number.parseInt(hex[1].slice(i, i + 2), 16));
  const fn = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(colour.trim());
  return fn ? fn.slice(1, 4).map(Number) : null;
};

const isAccent = (fill: string | undefined, accent: string) => {
  const a = rgb(fill);
  const b = rgb(accent);
  return (
    !!a &&
    !!b &&
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= ACCENT_NEAR
  );
};

// An eyebrow is set in capitals in the accent and names the story's section, not a mark.
const isEyebrow = (words: string) =>
  /\p{L}/u.test(words) && words === words.toUpperCase();

const subjectHeads = (ctx: SubjectContext) =>
  new Set(placesNamed(ctx.places.join(" · "), ctx.table));

const sameLine = (a: TextRun, b: TextRun) => {
  const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return overlap >= 0.5 * Math.min(a.bottom - a.top, b.bottom - b.top);
};

/** The places the accent is carried by in a still or in a video's last shot. */
export function accentedPlaces(svg: string, ctx: SubjectContext): string[] {
  const frame = readFrames(svg)
    .filter((f) => f.runs.length)
    .at(-1);
  if (!frame) return [];
  const runs = frame.runs;
  const accented = new Set<string>();
  for (const run of runs) {
    if (!isAccent(run.fill, ctx.accent) || isEyebrow(run.words)) continue;
    let named = placesNamed(run.words, ctx.table);
    if (!named.length) {
      // A value printed in the accent belongs to the label on its row.
      const label = runs
        .filter((o) => o !== run && sameLine(o, run))
        .map((o) => ({ o, named: placesNamed(o.words, ctx.table) }))
        .filter((c) => c.named.length)
        .sort(
          (a, b) =>
            Math.min(
              Math.abs(a.o.right - run.left),
              Math.abs(a.o.left - run.right),
            ) -
            Math.min(
              Math.abs(b.o.right - run.left),
              Math.abs(b.o.left - run.right),
            ),
        )[0];
      named = label?.named ?? [];
    }
    for (const n of named) accented.add(n);
  }
  return [...accented];
}

export function accentDefects(
  svg: string,
  ctx: SubjectContext,
  where?: string,
): VisualDefect[] {
  const subject = subjectHeads(ctx);
  if (!subject.size) return [];
  const accented = accentedPlaces(svg, ctx);
  if (!accented.length || accented.some((p) => subject.has(p))) return [];
  return [
    {
      kind: "accent-off-subject",
      detail: `the accent is carried by ${accented.join(", ")} while the subject is ${[...subject].join(", ")}`,
      where,
    },
  ];
}

type Props = {
  series?: { name?: string; pts?: unknown[][] }[];
  keys?: unknown[][];
  gaps?: { series?: number; from?: number; to?: number }[];
};

/** Vertices a video draws at a time the data leaves empty for that series, unless the line breaks there. */
export function gapDefects(
  props: unknown,
  table: Table,
  where?: string,
): VisualDefect[] {
  const p = props as Props;
  if (!Array.isArray(p?.series) || !Array.isArray(p.keys)) return [];
  const timeAt = new Map(
    p.keys
      .filter((k) => typeof k?.[1] === "string")
      .map((k) => [Number(k[0]), String(k[1])]),
  );
  const at = valuesAt(table);
  const found: VisualDefect[] = [];
  p.series.forEach((s, i) => {
    const place = placesNamed(s.name ?? "", table)[0];
    if (!place) return;
    const empty: string[] = [];
    for (const pt of s.pts ?? []) {
      const t = Number(pt[0]);
      const y = Number(pt[1]);
      if (pt[3] === 1 || !Number.isFinite(y)) continue;
      if (
        (p.gaps ?? []).some(
          (g) =>
            (g.series === i || g.series === -1) &&
            Number(g.from) <= t &&
            t <= Number(g.to),
        )
      )
        continue;
      const time = timeAt.get(t);
      if (time && !at(place, time).length) empty.push(`${time} at ${y}`);
    }
    if (empty.length)
      found.push({
        kind: "gap-drawn",
        detail: `${place} is drawn at ${empty.join(", ")} where the data holds no value`,
        where,
      });
  });
  return found;
}

/** A named subject a map draws below the size a reader finds and marks with no label. */
export function unmarkedDefects(
  regions: Region[],
  mapWords: string[],
  ctx: SubjectContext,
  where?: string,
): VisualDefect[] {
  const subject = subjectHeads(ctx);
  if (!subject.size || !regions.length) return [];
  const areaOf = new Map<string, number>();
  for (const r of regions)
    for (const place of placesNamed(
      `${r.name ?? ""} · ${r.key ?? ""}`,
      ctx.table,
    ))
      areaOf.set(place, (areaOf.get(place) ?? 0) + r.area);
  const labelled = new Set(mapWords.flatMap((w) => placesNamed(w, ctx.table)));
  return [...subject]
    .filter(
      (place) =>
        areaOf.has(place) &&
        areaOf.get(place)! < MIN_SUBJECT_AREA &&
        !labelled.has(place),
    )
    .map((place) => ({
      kind: "subject-unmarked" as const,
      detail: `${place} is drawn on ${Math.round(areaOf.get(place)!)} px² with no label or marker`,
      where,
    }));
}

/** A still map's keyed regions (screen area inside its band) and the words drawn over that band. */
export function stillRegions(svg: string): {
  regions: Region[];
  mapWords: string[];
} {
  const frame = readFrames(svg)
    .filter((f) => f.keyed.length)
    .at(-1);
  if (!frame) return { regions: [], mapWords: [] };
  const band: Box = frame.band ?? {
    left: 0,
    top: 0,
    right: frame.width,
    bottom: frame.height,
  };
  const byKey = new Map<string, Region>();
  for (const { key, name, ring } of frame.keyed) {
    const r = byKey.get(key) ?? { key, name, area: 0 };
    r.name ??= name;
    r.area += ringArea(clipRing(ring, band));
    byKey.set(key, r);
  }
  const mapWords = frame.runs
    .filter(
      (r) =>
        r.right > band.left &&
        r.left < band.right &&
        r.bottom > band.top &&
        r.top < band.bottom,
    )
    .map((r) => r.words);
  return { regions: [...byKey.values()], mapWords };
}

/** On a page, a subject counts as shown when any card a reader stops on shows it, per viewport. */
export function pageSubjectDefects(
  shots: PageShot[],
  ctx: SubjectContext,
): VisualDefect[] {
  const found: VisualDefect[] = [];
  for (const viewport of ["desktop", "phone"] as const) {
    const mine = shots.filter(
      (s) => s.viewport === viewport && s.read.regions.length,
    );
    if (!mine.length) continue;
    const per = mine.map((s) =>
      unmarkedDefects(s.read.regions, s.read.mapWords, ctx, viewport),
    );
    const always = per[0].filter((d) =>
      per.every((p) =>
        p.some(
          (o) =>
            o.detail.split(" is drawn")[0] === d.detail.split(" is drawn")[0],
        ),
      ),
    );
    found.push(...always);
  }
  return found;
}

/** The story's subject, data and accent for a kept run (`<run>/STORYBOARD.md`, `beats/<beat>/data.json`). */
export function subjectContextOf(
  storyDir: string,
  beat = "1",
): SubjectContext | null {
  const board = join(storyDir, "STORYBOARD.md");
  const data = join(storyDir, "beats", beat, "data.json");
  const palette = join(storyDir, "PALETTE.md");
  if (![board, data, palette].every(existsSync)) return null;
  const text = readFileSync(board, "utf8");
  const field = (name: string) =>
    new RegExp(`^${name}:\\s*"?(.*?)"?\\s*$`, "m").exec(text)?.[1]?.trim();
  const table = JSON.parse(readFileSync(data, "utf8")) as Table;
  const accent = /^accent:\s*"?(#[0-9A-Fa-f]{6})/m.exec(
    readFileSync(palette, "utf8"),
  )?.[1];
  if (!accent) return null;
  // A subject written as a topic ("illiteracy rate in Brazil by state") names no place; the takeaway does.
  const subject = field("subject") ?? "";
  const places = placesNamed(subject, table).length
    ? [subject]
    : [field("takeaway") ?? subject];
  return { places, table, accent };
}
