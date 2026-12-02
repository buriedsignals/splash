/**
 * Sixteen European countries, 2000 against 2024, one panel each, drawn THROUGH the design base. The
 * first `small multiples` component in this tree.
 *
 * WHY THIS FORM CARRIES WHAT THE SLOPE COULD NOT. `proof/static-slope-europe-lowcarbon` draws the
 * same two dates on the same countries and can carry six of them: a slope has no value axis, so it
 * owes every end value it prints, and sixteen labels on one rail push each other off their own lines.
 * Split into panels, each pair gets its own space and its own numbers, and all sixteen fit. The cut
 * bought the count — which is what this family is for.
 *
 * `panels-share-one-scale-or-they-are-not-multiples` (Ferdio viz99, ONS, ABC — three publications) —
 * one vertical scale, 0 to 100 %, governs all sixteen. Ferdio's own words: that is what separates
 * this from sixteen unrelated charts in a grid.
 *
 * `the-cut-replaces-the-boundary` (Datawrapper, Ferdio viz99) — no rules between panels, no
 * alternating tint, no grid. The gap IS the boundary. Each panel draws its own short baseline,
 * exactly as wide as its own pair, because a gap that means "new axis" has to look like one.
 *
 * `what-is-shared-is-stated-once-and-what-varies-is-repeated` (ProPublica, ONS) — the two dates and
 * the unit are common to every panel, so they are stated once, in the key. The country's name and
 * its three numbers belong to the panel and are drawn in it. The test: a reader looking at one panel
 * can read it.
 *
 * `two-states-of-one-measure-are-one-hue-at-two-chromas` — the two columns are one measure at two
 * moments, so one hue at two strengths.
 */

import { scaleLinear } from "d3-scale";
import {
  deriveFurniture,
  measureText,
  measureTextBand,
  adjustToContrast,
  TEXT_CONTRAST_MIN,
} from "#shared/chart-beat/render-still.mjs";
import { mix } from "#shared/chart-beat/colour.mjs";
import { applyCase } from "#shared/chart-beat/registers.mjs";
import {
  EYEBROW_TO_DISPLAY,
  gapOf,
  leadOf,
  registerOf,
} from "#shared/design-base/register.mjs";
import { readerString } from "./reader-strings.mjs";

/** 960 x 540 at scale 2 is the `landscape` this beat pins — 1920 x 1080. */
const FRAME = { width: 960, height: 540 };

type RegisterName = "display" | "eyebrow" | "body" | "axis" | "annot" | "value";

export type Panel = {
  key: string;
  label: string;
  from: number;
  to: number;
  delta: number;
  thread: boolean;
};

export function DirectedSmallMultiples({
  locale,
  panels,
  states,
  ceiling,
  title,
  limits,
  reading,
  source,
  alt,
  eyebrow,
  format,
  formatDelta,
  unit,
  direction,
  treatments,
  onLadder,
  frame,
  foldNote = readerString("foldNote", locale),
}: {
  panels: Panel[];
  states: { from: string; to: string };
  ceiling: number;
  title: string[];
  limits: string[];
  reading: string[];
  source: string;
  alt: string;
  eyebrow: string;
  format: (v: number) => string;
  formatDelta: (v: number) => string;
  unit: string;
  /** The story's language (locale.mjs's localeOf), from the render. */
  locale?: string;
  direction: any;
  treatments: string[];
  onLadder?: (note: string) => void;
  /** What the key adds when the ladder folded panels away: "16 of 20 countries", in the story's language. */
  foldNote?: (drawn: number, all: number) => string;
  /** The frame this render draws at — `sizeFor(size)` halved, so one component
   *  serves landscape, portrait and square. Absent means the landscape this beat was accepted at. */
  frame?: { width: number; height: number };
}) {
  const { width, height } = frame ?? FRAME;
  const { ink, muted, grid } = deriveFurniture(direction.ground);
  const PAD = direction.pad;
  const on = (id: string) => treatments.includes(id);

  const reg = (name: RegisterName) => registerOf(direction, name);
  const display = reg("display");
  const eyebrowReg = reg("eyebrow");
  const body = reg("body");
  const axis = reg("axis");
  const annot = reg("annot");
  const value = reg("value");

  const set = (text: string, r: { transform: string }) =>
    applyCase(text, r.transform);
  const sizeOf = (r: any) => ({
    fontSize: r.fontSize,
    fontWeight: r.fontWeight,
    fontFamily: r.fontFamily,
  });
  const widthCache = new Map<string, number>();
  const widthOf = (text: string, r: any) => {
    const key = `${r.fontFamily}|${r.fontSize}|${r.fontWeight}|${r.letterSpacing}|${text}`;
    let w = widthCache.get(key);
    if (w === undefined) {
      w =
        Math.max(measureText(text, sizeOf(r)), measureText(text, { ...sizeOf(r), fontFamily: undefined })) +
        Number(r.letterSpacing ?? 0) * Math.max(0, text.length - 1);
      widthCache.set(key, w);
    }
    return w;
  };
  const BAND_PROBE = "Hxpg1,";
  const bandOf = (r: any) => measureTextBand(BAND_PROBE, sizeOf(r));

  const wrapCache = new Map<string, string[]>();
  function wrap(text: string, maxWidth: number, r: any): string[] {
    const key = `${r.fontFamily}|${r.fontSize}|${r.fontWeight}|${maxWidth}|${text}`;
    const hit = wrapCache.get(key);
    if (hit) return hit;
    const out: string[] = [];
    let current = "";
    for (const word of text.split(/\s+/)) {
      const trial = current ? `${current} ${word}` : word;
      if (current && widthOf(trial, r) > maxWidth) {
        out.push(current);
        current = word;
      } else current = trial;
    }
    if (current) out.push(current);
    wrapCache.set(key, out);
    return out;
  }

  const line = (r: any) => ({
    fontFamily: r.fontFamily,
    fontSize: r.fontSize,
    fontWeight: r.fontWeight,
    fontStyle: r.fontStyle,
    letterSpacing: r.letterSpacing,
    fill: r.fill,
  });
  const accentInk = adjustToContrast(
    direction.accent,
    direction.ground,
    TEXT_CONTRAST_MIN,
  );
  const mutedInk = adjustToContrast(muted, direction.ground, TEXT_CONTRAST_MIN);
  const annotBand = bandOf(annot);
  const valueBand = bandOf(value);
  const axisBand = bandOf(axis);

  /** ONE HUE, TWO CHROMAS — the two columns are one measure at two moments. */
  const fromFill = mix(direction.accent, direction.ground, 0.62);
  const toFill = direction.accent;

  // ── the ladder ────────────────────────────────────────────────────────────
  const column = width - PAD * 2;
  const titleLead = leadOf(display);
  const bodyLead = leadOf(body);
  const annotLead = leadOf(annot);
  const keyRoom = annotBand.ascent + annotBand.descent + 10;

  /** WHAT ONE PANEL OWES. Its name in the annot register, its two columns, its own baseline, and its
   *  delta in the value register beneath — every panel readable on its own, which is the test
   *  `what-is-shared-is-stated-once-and-what-varies-is-repeated` sets. Below this height a panel is a
   *  thumbnail of a chart rather than a chart. */
  const NAME_TO_BARS = 4;
  const BARS_TO_DELTA = 5;
  /** THE BAR HEIGHT IS A RUNG, AND IT IS THE LAST ONE SPENT BEFORE THE GRID GOES NARROW.
   *
   *  34px was measured on a 960px plate. At 540 the plate is 436 wide and 265 tall, and the arithmetic
   *  closes on itself: a four-column grid is the only one whose cells are wide enough for « Royaume-Uni »
   *  (84.6px against 74.7px at six columns), and four columns means four rows, and four rows of the
   *  34px block owe 328px of a plate that has 265. Every header rung was spent and it recovered 19.
   *  What is left to give is the bar, and a bar is a MARK, not type — no floor in the removal ladder
   *  protects it, and 24px still reads as a pair of columns where a name cut to « Royaume- » does not
   *  read as a country. Tried tallest first, so landscape never leaves 34. */
  const BAR_HEIGHTS = [34, 30, 26, 24];
  const blockFor = (barsH: number, withDelta: boolean) =>
    annotBand.ascent +
    annotBand.descent +
    NAME_TO_BARS +
    barsH +
    (withDelta ? BARS_TO_DELTA + valueBand.ascent + valueBand.descent : 0);
  /** THE GAP BETWEEN PANELS IS PART OF WHAT A PANEL OWES, and it is the thing this component was
   *  getting wrong.
   *
   *  THE DEFECT THIS EXISTS FOR. The first version reserved the block and let the grid divide what
   *  was left, which put each panel's name 7px under its own bars and 12px under the PREVIOUS
   *  panel's delta. Nothing collided, every guard was green, and `Grèce` read as if it belonged to
   *  Denmark's block. On a grid of panels, proximity IS the grouping — it is the only thing saying
   *  which name goes with which pair — so a gap that is merely larger is not enough. The gap between
   *  panels has to be CLEARLY larger than the gaps inside one, and `clearly` is a number the plate
   *  checks rather than a judgement it hopes for. */
  /** The floor is the GROUPING RULE itself — twice the largest gap inside a panel — rather than a
   *  flat 16px. At the block this beat was accepted with, 24% of the block is 16.8px and wins either
   *  way, so landscape does not move; at a shorter block the flat floor was asking for a gap larger
   *  than the rule it exists to serve. */
  const insideGapFor = () => Math.max(annotBand.descent + NAME_TO_BARS, BARS_TO_DELTA);
  const panelOwesFor = (barsH: number, withDelta: boolean) => {
    const block = blockFor(barsH, withDelta);
    return block + Math.max(block * 0.24, insideGapFor() * 2);
  };

  const layoutFor = (t: number, l: number, r: number) => {
    const titleLines = wrap(set(title[t], display), column, display);
    const limitLines = wrap(set(limits[l], body), column, body);
    const readingLines =
      r < 0 ? [] : wrap(set(reading[r], annot), column, annot);
    const sourceLines = wrap(set(source, body), column, body);
    const eyebrowBaseline = PAD + eyebrowReg.fontSize;
    const titleTop =
      eyebrowBaseline + gapOf(eyebrowReg, EYEBROW_TO_DISPLAY) + display.fontSize;
    const limitsTop =
      titleTop + titleLines.length * titleLead + gapOf(body, 0.4828);
    const sourceTop = height - PAD - (sourceLines.length - 1) * bodyLead;
    const readingTop = readingLines.length
      ? sourceTop - bodyLead - readingLines.length * annotLead
      : sourceTop - bodyLead * 0.4;
    const top = limitsTop + limitLines.length * bodyLead + keyRoom;
    const bottom = readingTop - gapOf(annot, 0.8571);
    return {
      titleLines,
      limitLines,
      readingLines,
      sourceLines,
      eyebrowBaseline,
      titleTop,
      limitsTop,
      readingTop,
      sourceTop,
      top,
      bottom,
    };
  };

  /** THE GRID IS A RUNG TOO. Sixteen panels can be 4 x 4, 6 x 3 or 8 x 2, and which one fits is a
   *  measurement rather than a preference: a wide grid buys panel height and costs panel width, and
   *  the panel owes a fixed height before it owes anything else. Widest-first, so the plate prefers
   *  the shape that gives each panel the most room. */
  const columnChoices = [4, 6, 8].filter((c) => c <= panels.length);
  const widestName = Math.max(
    ...panels.map((p) => widthOf(set(p.label, annot), annot)),
  );
  /** HOW MANY PANELS ARE DRAWN IS THE LAST RUNG BEFORE REFUSAL, and it is the only one that changes
   *  what the plate STATES — Horak §2.4.4 with §2.4.5's condition, which is that the reader is told
   *  it happened. So the key line says it, in the same breath as the unit.
   *
   *  It exists because at 1080x1080 the arithmetic has no other way out. Creme's header leaves the
   *  plate 436 x 202px; a country's name needs 95px of cell, so the grid can be four columns wide
   *  and no wider; four columns of sixteen is four rows; and four rows of 202px is 50px a panel,
   *  where a name, a pair of columns and a gap that groups them owe 56 at the shortest bar on the
   *  ladder. Every rung above this one was spent first and together they recovered 37px.
   *
   *  WHICH panels go is not "the last few". The standfirst names the largest and the smallest mover
   *  by name, so both ends are kept and the middle is what folds — a reader who is told « Malte
   *  gagne le plus, la Suède le moins » can find both on the plate. */
  const DRAWN_COUNTS = [...new Set([panels.length, 12, 8])].filter(
    (n) => n >= 4 && n <= panels.length,
  );
  const drawnFor = (n: number) =>
    n >= panels.length
      ? panels
      : [...panels.slice(0, n - 1), panels[panels.length - 1]];
  /** A GRID WHOSE CELLS CANNOT HOLD A COUNTRY'S NAME IS NOT A CANDIDATE, and that test belongs HERE
   *  and not after the choice. It used to be a throw at the end: the plate picked the first grid
   *  whose cells were TALL enough, then discovered the names did not fit and refused the whole
   *  direction — at 1080x1080 all three of them, for want of 10px on « Royaume-Uni ». A name is what
   *  makes a panel readable on its own, so it is a condition on the grid, exactly like the height. */
  const nameFitsAt = (cellW: number) => widestName <= cellW - 10;
  const rungs: Array<{
    count: number;
    withDelta: boolean;
    barsH: number;
    cols: number;
    title: number;
    limit: number;
    reading: number;
  }> = [];
  /** THE HEADLINE IS THE JOURNALIST'S TAKEAWAY, so it is the outermost loop: gx-small-multiples on
   *  Osaurus (2026-11-11) delivered its second, shorter title because a sixth column came later on this
   *  ladder than the title's second form — and the plate no longer said the takeaway.
   *  OUTERMOST IS WHAT IS PRESERVED LONGEST. The first rung that fits wins, so the loops run from
   *  the thing a reader can least afford to lose — the panels themselves — inward to the thing they
   *  can: the bar's height. Every count is tried with the delta before any count is tried without
   *  it, and every bar height is tried before the delta goes. */
  for (let t = 0; t < title.length; t++)
    for (const count of DRAWN_COUNTS)
      for (const withDelta of [true, false])
        for (const barsH of BAR_HEIGHTS)
          for (const cols of columnChoices)
            for (let l = 0; l < limits.length; l++) {
              for (let r = 0; r < reading.length; r++)
                rungs.push({
                  count,
                  withDelta,
                  barsH,
                  cols,
                  title: t,
                  limit: l,
                  reading: r,
                });
              rungs.push({
                count,
                withDelta,
                barsH,
                cols,
                title: t,
                limit: l,
                reading: -1,
              });
            }

  let fits: {
    rung: (typeof rungs)[number];
    layout: ReturnType<typeof layoutFor>;
    cellH: number;
  } | null = null;
  let best: { cellH: number; owed: number } = {
    cellH: -Infinity,
    owed: panelOwesFor(BAR_HEIGHTS[0], true),
  };
  for (const rung of rungs) {
    if (!nameFitsAt((width - PAD * 2) / rung.cols)) continue;
    const l = layoutFor(rung.title, rung.limit, rung.reading);
    const rowsOf = Math.ceil(rung.count / rung.cols);
    const cellH = (l.bottom - l.top) / rowsOf;
    const owes = panelOwesFor(rung.barsH, rung.withDelta);
    if (cellH > best.cellH) best = { cellH, owed: owes };
    if (cellH >= owes) {
      fits = { rung, layout: l, cellH };
      break;
    }
  }
  if (!fits)
    throw new Error(
      `${panels.length} panels do not fit this direction: the widest grid whose cells can hold a ` +
        `panel's own name (${widestName.toFixed(0)}px) gives each ${best.cellH.toFixed(1)}px of ` +
        `height, and a panel that carries its name, its columns and its delta owes ` +
        `${best.owed.toFixed(1)}px. Draw fewer panels, or publish taller.`,
    );
  const { layout, cellH } = fits;
  const BARS_H = fits.rung.barsH;
  const WITH_DELTA = fits.rung.withDelta;
  const drawn = drawnFor(fits.rung.count);
  const folded = panels.length - drawn.length;
  const blockH = blockFor(BARS_H, WITH_DELTA);
  const panelOwes = panelOwesFor(BARS_H, WITH_DELTA);
  const cols = fits.rung.cols;
  const rowsOf = Math.ceil(drawn.length / cols);
  const cellW = (width - PAD * 2) / cols;
  onLadder?.(
    `ladder: headline ${fits.rung.title + 1}, standfirst ${fits.rung.limit + 1}, reading ` +
      (fits.rung.reading < 0 ? "dropped" : `form ${fits.rung.reading + 1}`) +
      ` · grid ${cols} x ${rowsOf}, panel ${cellW.toFixed(0)} x ${cellH.toFixed(0)}px, owed ${panelOwes.toFixed(0)}px` +
      (BARS_H === BAR_HEIGHTS[0] ? "" : ` · bars ${BARS_H}px`) +
      (WITH_DELTA ? "" : " · deltas dropped") +
      (folded ? ` · ${drawn.length} of ${panels.length} panels drawn` : ""),
  );

  /** Inside a panel: the name on top, the two columns on a shared scale, the panel's own baseline,
   *  the delta beneath. The bars are sized from the SHARED ceiling, never from the panel's own
   *  maximum — that is the whole rule. */
  const barsTop = annotBand.ascent + annotBand.descent + NAME_TO_BARS;
  const barsH = BARS_H;
  /** The block sits at the top of its cell, so every pixel of slack the grid gave falls BETWEEN
   *  panels rather than inside them — and the grouping is then checked, not assumed. */
  const insideGap = insideGapFor();
  const betweenGap = cellH - blockH + annotBand.ascent;
  if (betweenGap < insideGap * 2)
    throw new Error(
      `panels are ${betweenGap.toFixed(1)}px apart and the gaps inside one are ${insideGap.toFixed(1)}px. ` +
        `A name that close to the panel above it reads as belonging to it. Draw fewer panels, or ` +
        `publish taller.`,
    );
  onLadder?.(
    `grouping: ${betweenGap.toFixed(1)}px between panels against ${insideGap.toFixed(1)}px inside one`,
  );
  /** §2.4.5's condition, drawn: a plate that folded four countries away says so on the line that
   *  already states what is shared. */
  const keyNote = folded
    ? `${unit} · ${foldNote(drawn.length, panels.length)}`
    : unit;
  const y = scaleLinear().domain([0, ceiling]).range([barsH, 0]);
  const barW = Math.min(cellW * 0.2, 22);
  const gap = Math.min(cellW * 0.1, 12);

  /** Kept as a guard although the rung search already refuses a grid that fails it: the two must
   *  agree, and a silent disagreement would print a cut name. */
  if (!nameFitsAt(cellW))
    throw new Error(
      `a panel name does not fit its panel at ${cellW.toFixed(0)}px wide. Every panel carries its ` +
        `own name — that is what makes it readable alone — so the grid must be narrower.`,
    );

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={alt}
    >
      <rect x={0} y={0} width={width} height={height} fill={direction.ground} />

      <text x={PAD} y={layout.eyebrowBaseline} {...line(eyebrowReg)}>
        {set(eyebrow, eyebrowReg)}
      </text>
      {layout.titleLines.map((l, i) => (
        <text
          key={l + i}
          x={PAD}
          y={layout.titleTop + i * titleLead}
          {...line(display)}
        >
          {l}
        </text>
      ))}
      {layout.limitLines.map((l, i) => (
        <text
          key={l + i}
          x={PAD}
          y={layout.limitsTop + i * bodyLead}
          {...line(body)}
        >
          {l}
        </text>
      ))}
      {layout.readingLines.map((l, i) => (
        <text
          key={`r${i}`}
          x={PAD}
          y={layout.readingTop + i * annotLead}
          {...line(annot)}
          fill={mutedInk}
        >
          {l}
        </text>
      ))}
      {layout.sourceLines.map((l, i) => (
        <text
          key={`s${i}`}
          x={PAD}
          y={layout.sourceTop + i * bodyLead}
          {...line(body)}
        >
          {l}
        </text>
      ))}

      {/* WHAT IS SHARED, STATED ONCE: the two dates, in their own columns' fills, and the ceiling
          the sixteen panels are drawn against. Nothing here is repeated in a panel. */}
      <g>
        {[
          { text: states.from, fill: fromFill, at: PAD },
          {
            text: states.to,
            fill: toFill,
            at: PAD + widthOf(set(states.from, annot), annot) + 30,
          },
        ].map((s) => (
          <g key={s.text}>
            <rect
              x={s.at}
              y={layout.top - keyRoom + 2}
              width={annotBand.ascent * 0.8}
              height={annotBand.ascent * 0.8}
              fill={s.fill}
            />
            <text
              x={s.at + annotBand.ascent * 0.8 + 6}
              y={layout.top - keyRoom + 2 + annotBand.ascent * 0.8}
              {...line(annot)}
              fill={adjustToContrast(
                s.fill,
                direction.ground,
                TEXT_CONTRAST_MIN,
              )}
              fontWeight={700}
            >
              {set(s.text, annot)}
            </text>
          </g>
        ))}
        <text
          x={width - PAD}
          y={layout.top - keyRoom + 2 + annotBand.ascent * 0.8}
          textAnchor="end"
          {...line(axis)}
          fill={mutedInk}
        >
          {set(keyNote, axis)}
        </text>
      </g>

      {drawn.map((p, i) => {
        const cx = PAD + (i % cols) * cellW;
        const cy = layout.top + Math.floor(i / cols) * cellH;
        const base = cy + barsTop + barsH;
        const x0 = cx + cellW / 2 - barW - gap / 2;
        const x1 = cx + cellW / 2 + gap / 2;
        const ink0 = p.thread ? accentInk : mutedInk;
        return (
          <g key={p.key}>
            <text
              x={cx + cellW / 2}
              y={cy + annotBand.ascent}
              textAnchor="middle"
              {...line(annot)}
              fill={ink0}
              fontWeight={p.thread ? 700 : annot.fontWeight}
            >
              {set(p.label, annot)}
            </text>

            <rect
              x={x0}
              y={base - (barsH - y(p.from))}
              width={barW}
              height={barsH - y(p.from)}
              fill={fromFill}
            />
            <rect
              x={x1}
              y={base - (barsH - y(p.to))}
              width={barW}
              height={barsH - y(p.to)}
              fill={toFill}
            />

            {/* THE PANEL'S OWN BASELINE — exactly as wide as its own pair, so the gap between panels
                reads as the end of one axis rather than as empty space. */}
            <line
              x1={x0 - 2}
              x2={x1 + barW + 2}
              y1={base + 0.5}
              y2={base + 0.5}
              stroke={grid}
              strokeWidth={direction.stroke.rule}
            />

            {/* THE DELTA, in the value register, under the panel it belongs to — unless the ladder
                had to spend it. It is a per-panel annotation, and the removal ladder puts
                annotations ahead of the data itself. */}
            {WITH_DELTA && (
              <text
                x={cx + cellW / 2}
                y={base + valueBand.ascent + BARS_TO_DELTA}
                textAnchor="middle"
                {...line(value)}
                fill={ink0}
                fontWeight={p.thread ? 700 : value.fontWeight}
              >
                {set(formatDelta(p.delta), value)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
