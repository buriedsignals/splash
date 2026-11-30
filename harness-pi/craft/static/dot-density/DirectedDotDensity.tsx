/**
 * Europe's low-carbon power stations, one dot each, drawn THROUGH the design base. The first
 * `dot density` component in this tree, and the second map beat.
 *
 * `the-dots-resolution-is-what-the-data-supports` (La Nación, ProPublica) — every dot sits at the
 * latitude and longitude the source recorded for that station. That rule is why this beat exists at
 * all: the first attempt was one dot per terawatt-hour scattered inside a country's outline, which
 * draws a texture the source cannot support — every cluster an artefact of the random number
 * generator, every hole one too.
 *
 * `a-quantity-is-made-countable-by-drawing-its-units` (ProPublica, Ferdio) — one dot is one station.
 * A real thing, in its real place.
 *
 * `the-basemap-gives-up-its-contrast` (La Nación's `#FEFEFE`, ProPublica's `#FDFDFD`) — against a
 * dense point field that is the only way the points stay countable. The land is a step off the
 * ground, the coastline barely more.
 *
 * `water-is-a-tint-not-a-grey` (Toxmap, SCMP) — from `palette`'s own grounded conventions, mixed
 * toward the direction's ground and checked against it.
 *
 * `the-subject-is-ringed-not-recoloured` (IiB, Reuters) — the seventy-two nuclear stations are the
 * subject, so they are ringed. Recolouring them would put a second hue on a plate whose whole
 * reading is one field's density.
 */

import {
  deriveFurniture,
  measureText,
  measureTextBand,
  adjustToContrast,
  contrast,
  TEXT_CONTRAST_MIN,
} from "#shared/chart-beat/render-still.mjs";
import { mix } from "#shared/chart-beat/colour.mjs";
import { applyCase, DERIVED_SIZE_RATIO } from "#shared/chart-beat/registers.mjs";
import { frameInsetFor, viewedAtCssPx } from "#shared/chart-beat/sizes.mjs";
import {
  EYEBROW_TO_DISPLAY,
  gapOf,
  leadOf,
  registerOf,
} from "#shared/design-base/register.mjs";
// KIT CHANGE: the water convention from the map trunk, which a beat folder can reach; it is the
// same hue palette's grounded "water" convention names.
import { WATER_HUE } from "#shared/map-beat/tints.mjs";

/** 960 x 540 at scale 2 is the `landscape` this beat pins — 1920 x 1080. */
const FRAME = { width: 960, height: 540 };

type RegisterName = "display" | "eyebrow" | "body" | "axis" | "annot" | "value";

export type Shape = { iso: string; d: string };
export type Dot = { x: number; y: number; subject: boolean };

export function DirectedDotDensity({
  plate,
  shapes,
  dots,
  aspect,
  dotIs,
  subjectNote,
  limitNote,
  title,
  limits,
  reading,
  source,
  alt,
  eyebrow,
  direction,
  treatments,
  onLadder,
  frame,
}: {
  /** The baked MapTiler basemap for THIS direction, already a data URI. */
  plate: string;
  shapes: Shape[];
  dots: Dot[];
  aspect: number;
  dotIs: string;
  subjectNote: string;
  limitNote: string;
  title: string[];
  limits: string[];
  reading: string[];
  source: string;
  alt: string;
  eyebrow: string;
  direction: any;
  treatments: string[];
  onLadder?: (note: string) => void;
  /** The frame this render draws at — `sizeFor(size)` halved, so one component
   *  serves landscape, portrait and square. Absent means the landscape this beat was accepted at. */
  frame?: { width: number; height: number };
}) {
  const { width, height } = frame ?? FRAME;
  const SIZE =
    width > height ? "landscape" : width === height ? "square" : "portrait";
  const { ink, muted } = deriveFurniture(direction.ground);
  /**
   * THE MARGIN IS A PROPORTION OF THE PLATE, AND THE DIRECTION FILED ITS OWN ON A 960-WIDE ONE.
   *
   * Stacked, it is spent twice over: height at the top and foot, which is the band the map has to
   * come out of, and width on the column the headline sets across. `nocturne`'s filed 56 is 12 % of
   * the plate it was measured on and 21 % of a 540-wide one. Scaled rather than replaced, so the
   * directions still differ from each other, and never below the toolchain's own inset for the size
   * (`frameInsetFor`, two type floors).
   */
  const PAD =
    SIZE === "landscape"
      ? direction.pad
      : Math.max(
          frameInsetFor(SIZE) / 2,
          Math.round((direction.pad * width) / FRAME.width),
        );
  const on = (id: string) => treatments.includes(id);

  const reg = (name: RegisterName) => registerOf(direction, name);
  const display = reg("display");
  const eyebrowReg = reg("eyebrow");
  const body = reg("body");
  const axis = reg("axis");
  const annot = reg("annot");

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
  const bandOf = (r: any) => measureTextBand("Hxpg1,", sizeOf(r));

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
  const axisBand = bandOf(axis);

  /** THE BASEMAP GIVES UP ITS CONTRAST — against 8 900 points that is the only way the points stay
   *  countable. The land is a small step off the ground; the coastline is barely more. */
  const land = mix(direction.ground, ink, 0.045);
  const coast = mix(direction.ground, ink, 0.16);
  const waterHue = WATER_HUE;
  const water = mix(direction.ground, waterHue, 0.14);
  if (contrast(water, direction.ground) > 1.6)
    throw new Error(
      `the water tint measures ${contrast(water, direction.ground).toFixed(2)}:1 against the ground; ` +
        `a basemap under a dense point field must stay under 1.6:1`,
    );
  const dotInk = direction.accent;
  const subjectInk = accentInk;

  // ── the layout: the map is the subject, so the text sits beside it ─────────
  const bodyLead = leadOf(body);
  const annotLead = leadOf(annot);
  const SHARES = [0.3, 0.34, 0.38, 0.42];
  const GUTTER = 24;
  const panelFor = (share: number) => Math.round((width - PAD * 2) * share);

  /**
   * TWO LAYOUTS, AND THE FRAME CHOOSES — the answer `static-choropleth-europe-lowcarbon` worked and
   * this beat had not taken.
   *
   * Beside the map is right at landscape: a map's aspect is fixed by the ground it shows, so the
   * copy goes in the column the map does not need. At a square or tall plate the arithmetic inverts
   * and there IS no such column. Measured 2026-09-23 at 540x960: the panel came to 131px, « 72 »
   * and « RÉACTEURS » do not fit in it as single WORDS, and the headline was drawn straight off the
   * end of its own column — « RÉACTE », « CENTRA », « BAS-CAR », « PUISSAN » — while the map beside
   * it was cropped to a sliver of Iceland and the Norwegian coast. The render succeeded: nothing in
   * this project measures a run against a PANEL's edge, only against the plate's.
   *
   * So below the width where a column can hold a map at least as wide as it is tall, the copy goes
   * on top at full width and the map takes a measured band underneath.
   */
  const besideWidth = width - PAD * 2 - panelFor(SHARES[0]) - GUTTER;
  const STACKED = besideWidth < height - PAD * 2;
  /** THE MAP IS THE SUBJECT, so a stacked ladder does not merely have to CLEAR the foot — it has to
   *  leave a map-sized band. A third of the usable height, which is the choropleth's own statement
   *  about what a map beat IS rather than a number tuned to make one plate pass. */
  const MIN_MAP_SHARE = 1 / 3;
  const mapBandFloor = STACKED ? (height - PAD * 2) * MIN_MAP_SHARE : 0;
  /** The room between where the copy stops and where the source's own line begins, with air at both
   *  edges — not `spare`, which answers what the panel had left over the plate's foot and is a lead
   *  too generous at the bottom. */
  /**
   * AND THE BAND STARTS WHERE THE INK STOPS, NOT WHERE A DROPPED LINE WOULD HAVE BEEN.
   *
   * `footTop` is the reading line's own baseline, and when the ladder DROPS the reading line it is
   * still the baseline that line would have had — a gap reserved above a block that is not drawn,
   * plus the block's own ascent and the gap before it. Measured on the square render of 2026-09-23:
   * the last copy baseline sat at 273 and the map's band began at 309.6, so 33px of the plate
   * belonged to nobody, and because the band is what sets the map's height on this frame, the map
   * was 208 x 158 where it could have been 237 x 180. `spare` keeps reading `footTop`, because that
   * is the number the BESIDE ladder was accepted on and landscape is not being re-tuned here.
   */
  const mapBandOf = (l: { copyBottom: number; sourceTop: number }) => {
    const top = l.copyBottom + annotLead * 0.9;
    return { top, height: l.sourceTop - bodyLead - top };
  };

  /**
   * HOW SMALL A HEADLINE MAY GET AND STILL BE ONE — the two floors the choropleth states. Stacked,
   * the headline is set across the whole plate instead of a third of it, and at 540 that is still
   * half the lines the 960 plate takes. The large-text relaxation binds only where the filed size
   * already clears it. Landscape never walks this ladder.
   */
  const LARGE_TEXT_CSS_PX = 24;
  const LARGE_TEXT_BOLD_CSS_PX = 18.66;
  const displayAt = (fontSize: number) => ({
    ...display,
    fontSize,
    letterSpacing: (display.letterSpacing * fontSize) / display.fontSize,
  });
  const displayRungs: Array<typeof display> =
    SIZE === "landscape"
      ? [display]
      : (() => {
          const largeText =
            (Number(display.fontWeight) >= 700
              ? LARGE_TEXT_BOLD_CSS_PX
              : LARGE_TEXT_CSS_PX) *
            (width / viewedAtCssPx(SIZE));
          const floor =
            display.fontSize >= largeText
              ? Math.max(largeText, display.fontSize * DERIVED_SIZE_RATIO)
              : display.fontSize * DERIVED_SIZE_RATIO;
          const out: Array<typeof display> = [display];
          for (let s = display.fontSize - 0.5; s >= floor - 1e-9; s -= 0.5)
            out.push(displayAt(Math.round(s * 100) / 100));
          return out;
        })();

  const layoutFor = (
    panel: number,
    t: number,
    l: number,
    r: number,
    dsp: typeof display,
  ) => {
    const titleLines = wrap(set(title[t], dsp), panel, dsp);
    const dspLead = leadOf(dsp);
    const standfirstLines = wrap(set(limits[l], body), panel, body);
    const readingLines =
      r < 0 ? [] : wrap(set(reading[r], annot), panel, annot);
    const sourceLines = wrap(set(source, body), panel, body);
    /** THE LIMIT NOTE WRAPS TOO. It was drawn as one unwrapped run and ran straight under the map —
     *  and no guard saw it, because the overlap and frame guards measure the PLATE's frame and this
     *  text was well inside that. A panel is a frame too, and every run in it is measured against
     *  the panel's own width. */
    const limitLines = wrap(set(limitNote, axis), panel, axis);
    /** EVERY RUN IN THE PANEL IS WRAPPED AGAINST THE PANEL. The key's two lines were drawn
     *  unwrapped and `nocturne`, whose annot register is tracked capitals, ran the first one under
     *  the map. There is no such thing as a line short enough to skip this: how wide a string is
     *  depends on the direction, and a direction is exactly what changes between plates. */
    const swatchInset = 18;
    const dotLines = wrap(set(dotIs, annot), panel - swatchInset, annot);
    const subjectLines = wrap(set(subjectNote, annot), panel - swatchInset, annot);
    const eyebrowBaseline = PAD + eyebrowReg.fontSize;
    const titleTop =
      eyebrowBaseline + gapOf(eyebrowReg, EYEBROW_TO_DISPLAY) + dsp.fontSize;
    const limitsTop =
      titleTop + titleLines.length * dspLead + gapOf(body, 0.5517);
    const keyTop =
      limitsTop +
      standfirstLines.length * bodyLead +
      gapOf(annot, 0.8571) +
      annotBand.ascent;
    const limitTop = keyTop + (dotLines.length + subjectLines.length) * annotLead;
    const limitLead = axisBand.ascent + axisBand.descent + 2;
    const readingTop =
      limitTop + limitLines.length * limitLead + annotBand.ascent + gapOf(annot, 0.4286);
    const sourceTop = height - PAD - (sourceLines.length - 1) * bodyLead;
    const footTop =
      readingTop + Math.max(0, readingLines.length - 1) * annotLead;
    /** The last descender the copy actually draws: the reading line's when there is one, and the
     *  limit note's when the ladder has spent it. */
    const copyBottom = readingLines.length
      ? readingTop + (readingLines.length - 1) * annotLead + annotBand.descent
      : limitTop + Math.max(0, limitLines.length - 1) * limitLead + axisBand.descent;
    return {
      titleLines,
      titleLead: dspLead,
      footTop,
      copyBottom,
      standfirstLines,
      dotLines,
      subjectLines,
      swatchInset,
      limitLines,
      readingLines,
      sourceLines,
      eyebrowBaseline,
      titleTop,
      limitsTop,
      keyTop,
      limitTop,
      limitLead,
      readingTop,
      sourceTop,
      spare: sourceTop - bodyLead * 0.9 - footTop,
    };
  };

  const rungs: Array<{
    share: number;
    title: number;
    limit: number;
    reading: number;
    display: typeof display;
  }> = [];
  /** Stacked there is one column and it is the whole plate, so the share rung does not exist; the
   *  headline's SIZE takes its place as the last thing spent. */
  for (const share of STACKED ? [1] : SHARES)
    for (let t = 0; t < title.length; t++)
      for (const dsp of displayRungs)
        for (let l = 0; l < limits.length; l++) {
          for (let r = 0; r < reading.length; r++)
            rungs.push({ share, title: t, limit: l, reading: r, display: dsp });
          rungs.push({ share, title: t, limit: l, reading: -1, display: dsp });
        }
  let fits: {
    rung: (typeof rungs)[number];
    layout: ReturnType<typeof layoutFor>;
  } | null = null;
  for (const rung of rungs) {
    const l = layoutFor(
      panelFor(rung.share),
      rung.title,
      rung.limit,
      rung.reading,
      rung.display,
    );
    if ((STACKED ? mapBandOf(l).height : l.spare) >= mapBandFloor) {
      fits = { rung, layout: l };
      break;
    }
  }
  if (!fits)
    throw new Error(
      (STACKED
        ? `the copy leaves no room for the map in this direction: the shortest rung at the smallest ` +
          `headline still leaves less than the ${mapBandFloor.toFixed(0)}px band a map beat owes. `
        : `the panel's copy does not fit its column in this direction, at any share. `) +
        `Give the beat shorter forms — do not shrink the map, which is the subject.`,
    );
  const layout = fits.layout;
  const drawnDisplay = fits.rung.display;
  const titleLead = layout.titleLead;
  const panel = STACKED ? width - PAD * 2 : panelFor(fits.rung.share);
  const band = mapBandOf(layout);
  const mapBox = STACKED
    ? { x: PAD, y: band.top, width: width - PAD * 2, height: band.height }
    : {
        x: PAD + panel + GUTTER,
        y: PAD,
        width: width - PAD * 2 - panel - GUTTER,
        height: height - PAD * 2,
      };
  /** BESIDE: FILL THE BOX AND CROP, never letterbox — the map is the subject, the box is as tall as
   *  the plate, and the ground it gives up is the far east. STACKED: FIT inside the band instead.
   *  The box is only as tall as the copy left it, so filling it would draw the map through the
   *  source line. A whole map that is smaller is a map; a cropped strip of one is not. */
  const fill = STACKED
    ? Math.min(mapBox.width, mapBox.height * aspect)
    : Math.max(mapBox.width, mapBox.height * aspect);
  const mapW = fill;
  const mapH = fill / aspect;
  /** STACKED: the fitted map is CENTRED in its band. At square the copy leaves a band 468 wide and
   *  158 tall, and Europe at 1.32:1 comes to 208 across — left-anchored, the other 260px of the band
   *  were a slab of the backstop's water with nothing in it. The choropleth stacks a map that fills
   *  its band's width and never meets this case; here the band's shape and the camera's are far
   *  enough apart that the map is an object on the plate rather than a full-width strip, and an
   *  object is centred. */
  const mapX = STACKED
    ? mapBox.x + (mapBox.width - mapW) / 2
    : mapBox.x;
  const mapY = mapBox.y + (mapBox.height - mapH) / 2;
  /** WHERE THE BAKED PLATE IS DRAWN. Beside, it is stretched to the box, which is what this beat
   *  has always done and what landscape was accepted on — the box's 1.30:1 and the camera's 1.32:1
   *  differ by a percent there and the coastlines sit on their own ground. Stacked, the box's shape
   *  is whatever the copy left and the two no longer agree at all, so the plate is drawn at the
   *  MAP's own rect: one geometry for the basemap, the outlines and the dots, and the clip does the
   *  cropping instead of `preserveAspectRatio`. */
  const plateRect = STACKED
    ? { x: mapX, y: mapY, width: mapW, height: mapH }
    : mapBox;
  /** AND THE CAMERA IS THE PLATE'S OWN RECT WHEN IT IS FITTED. The clip and the water backstop are
   *  the box in the beside layout, where the map fills it and overflows; stacked they are the map
   *  itself, so nothing paints sea where the plate has no map. */
  const camera = plateRect;
  onLadder?.(
    `ladder: headline ${fits.rung.title + 1}, standfirst ${fits.rung.limit + 1}, reading ` +
      (fits.rung.reading < 0 ? "dropped" : `form ${fits.rung.reading + 1}`) +
      ` · ${STACKED ? "stacked" : `panel ${panel}px`} · headline ` +
      `${drawnDisplay.fontSize.toFixed(1)}px · map ${mapW.toFixed(0)} x ${mapH.toFixed(0)} · ` +
      `${dots.length} dots`,
  );

  /** THE DOT'S SIZE IS A MEASUREMENT, NOT A TASTE. At this camera a station is a point, and the
   *  radius is set so the densest region reads as texture rather than as ink: half a pixel of the
   *  drawn map per dot, floored so a lone station in Iceland is still visible. */
  const r = Math.max(1.1, mapW / 900);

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
          {...line(drawnDisplay)}
        >
          {l}
        </text>
      ))}
      {layout.standfirstLines.map((l, i) => (
        <text
          key={l + i}
          x={PAD}
          y={layout.limitsTop + i * bodyLead}
          {...line(body)}
        >
          {l}
        </text>
      ))}

      {/* WHAT ONE DOT IS, ON THE PLATE — the one thing the encoding cannot say for itself. */}
      <g>
        <circle cx={PAD + r + 1} cy={layout.keyTop - annotBand.ascent * 0.35} r={r} fill={dotInk} />
        {layout.dotLines.map((l, i) => (
          <text
            key={`d${i}`}
            x={PAD + layout.swatchInset}
            y={layout.keyTop + i * annotLead}
            {...line(annot)}
            fill={mutedInk}
          >
            {l}
          </text>
        ))}
        <circle
          cx={PAD + r + 1}
          cy={layout.keyTop + layout.dotLines.length * annotLead - annotBand.ascent * 0.35}
          r={r}
          fill={subjectInk}
        />
        <circle
          cx={PAD + r + 1}
          cy={layout.keyTop + layout.dotLines.length * annotLead - annotBand.ascent * 0.35}
          r={r + 2.4}
          fill="none"
          stroke={subjectInk}
          strokeWidth={direction.stroke.hairline}
        />
        {layout.subjectLines.map((l, i) => (
          <text
            key={`sub${i}`}
            x={PAD + layout.swatchInset}
            y={layout.keyTop + (layout.dotLines.length + i) * annotLead}
            {...line(annot)}
            fill={subjectInk}
            fontWeight={700}
          >
            {l}
          </text>
        ))}
        {layout.limitLines.map((l, i) => (
          <text
            key={`lim${i}`}
            x={PAD}
            y={layout.limitTop + i * layout.limitLead}
            {...line(axis)}
            fill={mutedInk}
          >
            {l}
          </text>
        ))}
      </g>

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

      <defs>
        <clipPath id="camera">
          <rect
            x={camera.x}
            y={camera.y}
            width={camera.width}
            height={camera.height}
          />
        </clipPath>
      </defs>

      <g clipPath="url(#camera)">
        {/* THE BASEMAP IS MAPTILER'S GEOGRAPHY IN THIS DIRECTION'S OWN TINTS, baked by `bake.mjs`
            once per filed direction. The rect underneath is a backstop: the image is opaque and
            covers the box exactly, so a short bake would show the plate's own water rather than
            white paper. */}
        <rect
          x={camera.x}
          y={camera.y}
          width={camera.width}
          height={camera.height}
          fill={water}
        />
        <image
          href={plate}
          x={plateRect.x}
          y={plateRect.y}
          width={plateRect.width}
          height={plateRect.height}
          preserveAspectRatio="none"
        />
        {shapes.map((s) => (
          <path
            key={s.iso}
            d={s.d}
            transform={`translate(${mapX} ${mapY}) scale(${mapW / 1000})`}
            fill={land}
            stroke={coast}
            strokeWidth={0.5}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {/* THE FIELD. Every dot at the latitude and longitude its source recorded — the rule this
            beat exists for. Drawn at partial opacity so a cluster reads as density rather than as a
            blot, which is what makes the count legible. */}
        <g opacity={0.55}>
          {dots
            .filter((d) => !d.subject)
            .map((d, i) => (
              <circle
                key={i}
                cx={mapX + d.x * mapW}
                cy={mapY + d.y * mapW}
                r={r}
                fill={dotInk}
              />
            ))}
        </g>

        {/* THE SUBJECT, RINGED — not recoloured, because a second hue on a plate whose reading is
            one field's density would be a second encoding in the same channel. */}
        {on("the-subject-is-ringed-not-recoloured") &&
          dots
            .filter((d) => d.subject)
            .map((d, i) => (
              <g key={`s${i}`}>
                <circle
                  cx={mapX + d.x * mapW}
                  cy={mapY + d.y * mapW}
                  r={r + 2.6}
                  fill="none"
                  stroke={subjectInk}
                  strokeWidth={direction.stroke.hairline * 1.6}
                />
                <circle
                  cx={mapX + d.x * mapW}
                  cy={mapY + d.y * mapW}
                  r={r}
                  fill={subjectInk}
                />
              </g>
            ))}
      </g>
    </svg>
  );
}
