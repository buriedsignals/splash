// EVERYTHING ONE DIRECTION'S RENDER IS HANDED, BUILT IN BUN — the words, the five slots on one scale from zero for the
// totals, their members and the steps, the running total the steps walk, every text a counter passes through, the names
// beside the 2015 total and in their slots, the bracket, the colours and the states.
//
// Runs in Bun only.
//
// ZONE KIT COPY of proof/video-waterfall-germany-electricity-bridge/build.mjs. What changed: the subject and the words come
// from the beat (`./subject.mjs` computes the subject from beat.mjs, render-beat.mjs builds `copy`), the direction is the
// one the run selects (handed in, not read from a filed id), the stack order is the subject's (the member the bridge
// walks first on top), the tick step follows the peak (the proof's 200 TWh is what its 0–800 scale gives), every value
// is printed with the story's decimal separator (`copy.decimal`), and the chart-video skill's scripts are found through
// `skillScriptFrom` — a beat sits at stories/<slug>/beats/<id>/, and an installed root has no skills/ beside it.

import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { adjustToContrast, mix, NON_TEXT_CONTRAST_MIN, TEXT_CONTRAST_MIN } from "#shared/chart-beat/colour.mjs";
import { deriveFurniture } from "#shared/chart-beat/render-still.mjs";
import { frameInsetFor, sizeFor, videoExportSize } from "#shared/chart-video/sizes.mjs";
import { EYEBROW_TO_DISPLAY, registerOf } from "#shared/design-base/register.mjs";
import { resolveDirectionFamilies } from "#shared/design-base/resolve-families.mjs";
import { skillScriptFrom } from "#shared/design-base/skill-script.mjs";
import { splashRoot } from "#shared/design-base/splash-root.mjs";
import { stackLabels } from "./label-stack.mjs";
import { tenthsKey } from "./scene.mjs";
import { statesFor } from "./states.mjs";
import { tenth } from "./subject.mjs";
import { WATERFALL_VIDEO_TIMING } from "./timing-contract.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const chartVideo = (...parts) => skillScriptFrom(HERE, "chart-video", "scripts", ...parts);
const { applyCase } = await import(chartVideo("registers.mjs"));
const { BAND_PROBE, bandOf, CREDIT_ONE_LINE, DRAWN_WIDER, haloOf, registerAt, sourceCreditFor, titleCardFor, verticalInsetFor, widthOf } = await import(chartVideo("shots.mjs"));
const { videoRegistersOf } = await import(chartVideo("video-registers.mjs"));
export const ROOT = splashRoot(HERE);
/** The size this run exports at — `--size`, landscape when nothing asks. R2 names three and
 *  everything under it already answered per size; only this line pinned the beat to one. */
export const SIZE = videoExportSize();
export const REGISTER_NAMES = ["display", "eyebrow", "body", "annot", "value", "axis"];
const NB = "\u00A0";
const LABEL_GAP = 0.4;
/** The static plate's bar: 62 % of its slot. */
const BAR = 0.62;
/** Zone kit: the tick step is the 1-2-5 step that cuts the peak into three to six ticks (200 for the proof's 0–800). */
const tickStepOf = (max) => {
  for (let e = Math.floor(Math.log10(max)) - 2; ; e++) for (const m of [1, 2, 5]) if (max / (m * 10 ** e) <= 4) return m * 10 ** e;
};
/** The bracket stands this share of the way down from the lower total's top to zero — the static plate's own. */
const BRACKET_DOWN = 0.42;

/**
 * The beat one render is handed. `subject` is `subjectOf(beat)` (`./subject.mjs`); `copy` is the beat's words as
 * render-beat.mjs shapes them: `{ eyebrow, title: forms, years: [from, to], bracket(v), decimal, source: forms }`.
 */
export function loadBeat(subject, copy) {
  return { subject, states: statesFor(), copy };
}

/** A value to the tenth, a French comma, a true minus; a step always signed. */
export const valueText = (v, signed = false, decimal = ",") => `${v < 0 ? "−" : signed ? "+" : ""}${Math.abs(tenth(v)).toFixed(1).replace(".", decimal)}`;

export function textPerRegisterOf(copy, subject) {
  return {
    display: copy.title.join(" "),
    eyebrow: copy.eyebrow,
    body: copy.source.join(" "),
    annot: "",
    value: `${subject.members.map((m) => valueText(m.change, true, copy.decimal)).join(" ")} ${copy.bracket(subject.net)} 0123456789${copy.decimal}`,
    axis: `${copy.years.join(" ")} ${subject.members.map((m) => m.name).join(" ")} 0123456789 ${copy.source.join(" ")}`,
  };
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function buildDirection(id, chosen, { subject, states, copy }) {
  const direction = resolveDirectionFamilies(chosen, textPerRegisterOf(copy, subject));
  // Zone kit: the members stacked in a total, bottom to top — the one the bridge walks first sits on top.
  const STACK = subject.stack;
  const resolved = Object.fromEntries(REGISTER_NAMES.map((name) => [name, registerOf(direction, name)]));
  const registers = videoRegistersOf(resolved, SIZE);
  const k = registers.axis.fontSize / resolved.axis.fontSize;
  const row = sizeFor(SIZE);
  const stage = { width: row.width, height: row.height };
  const inset = frameInsetFor(SIZE);
  const vInset = verticalInsetFor(SIZE);
  for (const [name, r] of Object.entries(registers)) if (!(r.fontSize >= row.minTypePx)) throw new Error(`register ${name} is ${r.fontSize}px, under the ${row.minTypePx}px floor`);
  const { axis } = registers;
  const measure = (t, r) => {
    const cased = applyCase(t, r.transform);
    return { text: cased, width: widthOf(cased, r) };
  };
  const drawn = (w) => w * (1 + DRAWN_WIDER);
  const gap = LABEL_GAP * axis.lead;
  const band = bandOf(BAND_PROBE, axis);
  const boxOf = (line, b) => ({ x: line.x, y: line.y - b.ascent, w: drawn(line.width), h: b.ascent + b.descent });

  const titleCard = titleCardFor({ registers, eyebrow: copy.eyebrow, title: copy.title, size: SIZE, eyebrowToDisplay: EYEBROW_TO_DISPLAY });
  const { register: sourceRegister, ...credit } = sourceCreditFor({ registers, forms: copy.source, size: SIZE, k, ...CREDIT_ONE_LINE });
  const creditAt = { x: inset, y: stage.height - vInset - credit.height };

  // THE RUNNING TOTAL the steps walk, in the bridge's order.
  let running = subject.opening;
  const steps = subject.members.map((m) => {
    const step = { key: m.key, from: running, to: running + m.change };
    running = step.to;
    return step;
  });
  if (Math.abs(running - subject.closing) > 1e-9) throw new Error(`the walk ends at ${running}, the closing total is ${subject.closing}`);
  const peak = Math.max(subject.opening, ...steps.flatMap((s) => [s.from, s.to]));
  const TICK_STEP = tickStepOf(peak);
  const topTick = Math.ceil(peak / TICK_STEP) * TICK_STEP;

  // THE HORIZONTAL: the ticks at the left, five slots across the rest.
  const ticks = Array.from({ length: topTick / TICK_STEP + 1 }, (_, i) => i * TICK_STEP);
  const tickWords = ticks.map((t) => measure(String(t), axis));
  const tickRoom = drawn(Math.max(...tickWords.map((w) => w.width)));
  const left = inset + tickRoom + gap;
  const right = stage.width - inset;
  const slotW = (right - left) / 5;
  const barW = slotW * BAR;
  const slots = Array.from({ length: 5 }, (_, i) => ({ x: left + slotW * i + (slotW - barW) / 2, centre: left + slotW * i + slotW / 2 }));
  const centred = (word, x, y) => ({ ...word, x: x - drawn(word.width) / 2, y });

  /**
   * THE COUNTER'S SIZE IS A LADDER.
   *
   * The 2024 total counts from the opening to the closing in tenths, so the word in that slot CHANGES WIDTH
   * while it runs, and the widest text it passes through is what has to hold — otherwise the count spills into
   * the step beside it partway through, which no frame of the last shot would show. At 1920x1080 the register
   * holds it with room to spare: a 335px slot against « 639,2 » at 45px. At 1080 the slot is 168 and the same
   * word measures 150 at the 53px the size row's type scale gives nocturne, three pixels over the slot's own
   * width less a gap (measured 2026-09-23).
   *
   * So the value register steps down in half pixels until the widest counter holds, and never under the size
   * row's floor — `registerAt` down to a floor is the move `sourceCreditFor` already makes for the credit. The
   * first rung is the register itself, which is where landscape holds, so nothing already delivered moves. It
   * is settled here, above the vertical, because the room it is measured against is the slot's width and the
   * scale below depends on the band this register ends up with.
   */
  const counterRoom = slotW - gap;
  const counterTexts = [];
  for (let t = Math.round(Math.min(subject.opening, subject.closing) * 10); t <= Math.round(Math.max(subject.opening, subject.closing) * 10); t++) counterTexts.push(valueText(t / 10, false, copy.decimal));
  const widthAt = (text, r) => widthOf(applyCase(text, r.transform), r);
  const widestCounter = counterTexts.reduce((a, b) => (widthAt(b, registers.value) > widthAt(a, registers.value) ? b : a));
  const counterSteps = Math.max(0, Math.round((registers.value.fontSize - row.minTypePx) * 2));
  let value = null;
  for (let step = 0; step <= counterSteps && !value; step++) {
    const px = Math.max(row.minTypePx, Math.round((registers.value.fontSize - step / 2) * 4) / 4);
    const r = px === registers.value.fontSize ? registers.value : registerAt(registers.value, px);
    if (drawn(widthAt(widestCounter, r)) <= counterRoom) value = r;
  }
  if (!value)
    throw new Error(
      `a counter text does not hold in its slot: « ${applyCase(widestCounter, registers.value.transform)} » is ${Math.round(drawn(widthAt(widestCounter, registerAt(registers.value, row.minTypePx))))}px even at the ${row.minTypePx}px floor, against ${Math.round(counterRoom)}px of slot`,
    );
  const valueBand = bandOf(BAND_PROBE, value);

  /**
   * THE ROW OF NAMES UNDER THE SLOTS IS A LADDER.
   *
   * A bridge walks left to right and its five slots cannot become a column — the picture IS the walk. What can
   * change is the row of words under it. At 1920x1080 a slot is 335px and every name sits under its own; at
   * 1080 it is 170, and « Renouvelables » is 305px at the 36px floor a phone-read frame carries, so the row
   * refused outright (measured 2026-09-23, all three directions at portrait and at square).
   *
   * So the row steps: one row, then two staggered, then three. On `rows` rows a word's neighbour on its own row
   * is `rows` slots away, and what a rung has to hold is that no two words ON THE SAME ROW touch and none
   * leaves the frame — measured between the words themselves, because « Renouvelables » beside a « 2024 » and
   * a « Fossile » is not the same fit as beside another long one, and a word measured against its own slot
   * alone sent portrait to three rows where two read the association and three did not. The lowest row stays
   * where the single row was: the rows grow UPWARD, into the height a narrow frame has to spare, and the zero
   * line rises with them. Landscape holds on the first rung, so nothing already delivered moves.
   */
  const rowStep = band.ascent + band.descent + gap / 2;
  const slotWords = [measure(copy.years[0], axis), ...subject.members.map((m) => measure(m.name, axis)), measure(copy.years[1], axis)];
  const nameClash = (rows) => {
    for (const [i, w] of slotWords.entries()) {
      const reach = drawn(w.width);
      if (slots[i].centre - reach / 2 < inset || slots[i].centre + reach / 2 > stage.width - inset) return `« ${w.text} » runs off the frame under its slot`;
      const next = i + rows;
      if (next < slotWords.length && slots[i].centre + reach / 2 + gap > slots[next].centre - drawn(slotWords[next].width) / 2)
        return `« ${w.text} » runs into « ${slotWords[next].text} » on the same row, ${Math.round(rows * slotW)}px apart`;
    }
    return null;
  };
  const nameRows = [1, 2, 3].find((rows) => !nameClash(rows));
  if (!nameRows) throw new Error(`« ${slotWords.reduce((a, b) => (b.width > a.width ? b : a)).text} » does not hold in its slot: ${nameClash(3)}, even on three staggered rows`);
  /** Slot `i` sits on row `i % nameRows`; row 0 is the highest, and the last row keeps the single row's seat. */
  const nameBaselineOf = (i, lowest) => lowest - (nameRows - 1 - (i % nameRows)) * rowStep;

  // THE VERTICAL: the credit at the bottom, the name rows over it, the zero line over them; the scale the largest that
  // holds the top tick's word and the highest step's value under the frame's top margin.
  const namesBaseline = creditAt.y - gap - band.descent;
  const baseline = namesBaseline - (nameRows - 1) * rowStep - band.ascent - gap;
  const shift = (band.ascent - band.descent) / 2;
  const unit = Math.min((baseline - vInset - band.ascent + shift) / topTick, (baseline - vInset - valueBand.ascent - valueBand.descent - gap / 2) / peak);
  const yOf = (v) => baseline - v * unit;

  const tickLines = ticks.map((t, i) => ({ value: t, y: yOf(t), label: { ...tickWords[i], x: inset + tickRoom - drawn(tickWords[i].width), y: yOf(t) + shift } }));
  const years = copy.years.map((y, i) => centred(measure(y, axis), slots[i * 4].centre, nameBaselineOf(i * 4, namesBaseline)));

  // THE NAMES: beside the 2015 total at the middle of their member while it is a mix, then under their slot.
  const stack2015 = {};
  let base = 0;
  for (const key of STACK) {
    const m = subject.members.find((x) => x.key === key);
    stack2015[key] = { lo: base, hi: base + m.from };
    base += m.from;
  }
  // A member thinner than a line of text (solar's 0.06 TWh of a 2015 total) cannot hold its name at its middle: the names
  // are spread apart just enough to clear each other, in the stack's order (sealed6-pl-mix-change rerun, 2026-12-10).
  const besideYs = stackLabels(
    subject.members.map((m) => yOf((stack2015[m.key].lo + stack2015[m.key].hi) / 2) + shift),
    band.ascent + band.descent + gap / 4,
    vInset + band.ascent,
    baseline,
  );
  const members = subject.members.map((m, i) => {
    const word = slotWords[i + 1];
    const beside = { x: slots[0].x + barW + gap, y: besideYs[i] };
    if (!(beside.x + drawn(word.width) < slots[4].x)) throw new Error(`« ${m.name} » beside the 2015 total runs into the 2024 slot`);
    return { key: m.key, from: m.from, to: m.to, change: m.change, name: { ...word, beside, seat: { x: slots[i + 1].centre - drawn(word.width) / 2, y: nameBaselineOf(i + 1, namesBaseline) } } };
  });

  // EVERY TEXT A COUNTER PASSES THROUGH: the 2024 copy counts from the opening to the closing total, in tenths.
  const lo = Math.round(Math.min(subject.opening, subject.closing) * 10);
  const hi = Math.round(Math.max(subject.opening, subject.closing) * 10);
  const counts = {};
  for (let t = lo; t <= hi; t++) counts[String(t)] = measure(valueText(t / 10, false, copy.decimal), value);
  if (!counts[tenthsKey(subject.opening)] || !counts[tenthsKey(subject.closing)]) throw new Error("the counter's ends are not measured");
  const widest = drawn(Math.max(...Object.values(counts).map((c) => c.width)));
  if (!(widest <= slotW - gap)) throw new Error("a counter text does not hold in its slot");
  const totalGap = gap / 2 + valueBand.descent;

  // THE STEPS' VALUES, outside the growing edge: above a rise, below a fall.
  const stepLabels = steps.map((s, i) => {
    const word = measure(valueText(subject.members[i].change, true, copy.decimal), value);
    const rises = s.to > s.from;
    const y = rises ? yOf(s.to) - totalGap : yOf(s.to) + gap / 2 + valueBand.ascent;
    return centred(word, slots[i + 1].centre, y);
  });

  // THE BRACKET between the two totals' inner edges, under the lower top.
  const bracketY = yOf(Math.min(subject.opening, subject.closing)) + (baseline - yOf(Math.min(subject.opening, subject.closing))) * BRACKET_DOWN;
  const bracketWord = measure(copy.bracket(subject.closing - subject.opening), value);
  const bracket = { left: slots[0].x + barW, right: slots[4].x, y: bracketY, tick: gap / 2, label: centred(bracketWord, (slots[0].x + barW + slots[4].x) / 2, bracketY - totalGap) };

  // WHAT THE LAST SHOT HOLDS, asserted apart: no word on a bar or on another word, nothing above the top margin.
  const bars = [
    { what: "the 2015 total", x: slots[0].x, y: yOf(subject.opening), w: barW, h: subject.opening * unit },
    { what: "the 2024 total", x: slots[4].x, y: yOf(subject.closing), w: barW, h: subject.closing * unit },
    ...steps.map((s, i) => ({ what: `the ${s.key} step`, x: slots[i + 1].x, y: yOf(Math.max(s.from, s.to)), w: barW, h: Math.abs(s.to - s.from) * unit })),
  ];
  const openingLabel = centred(counts[tenthsKey(subject.opening)], slots[0].centre, yOf(subject.opening) - totalGap);
  const closingLabel = centred(counts[tenthsKey(subject.closing)], slots[4].centre, yOf(subject.closing) - totalGap);
  const words = [
    ...[openingLabel, closingLabel, bracket.label, ...stepLabels].map((l) => ({ what: `« ${l.text} »`, box: boxOf(l, valueBand) })),
    ...[...years, ...members.map((m) => ({ ...m.name, ...m.name.seat })), ...tickLines.map((t) => t.label)].map((l) => ({ what: `« ${l.text} »`, box: boxOf(l, band) })),
  ];
  words.forEach((a, i) => {
    if (a.box.y < vInset - gap) throw new Error(`${a.what} rises above the frame's top margin`);
    for (const b of words.slice(i + 1)) if (overlaps(a.box, b.box)) throw new Error(`${a.what} runs into ${b.what}`);
    for (const bar of bars) if (overlaps(a.box, bar)) throw new Error(`${a.what} runs into ${bar.what}`);
  });
  const bracketBox = { x: bracket.left, y: bracket.y - bracket.tick, w: bracket.right - bracket.left, h: 2 * bracket.tick };
  for (const w of words) if (w.what !== `« ${bracket.label.text} »` && overlaps(w.box, bracketBox)) throw new Error(`${w.what} runs into the bracket`);

  const { ground, accent } = direction;
  const { ink, muted, grid } = deriveFurniture(ground);
  const walked = (c, floor, what) => {
    const w = adjustToContrast(c, ground, floor);
    if (!w) throw new Error(`${what} has no variant that reads at ${floor}:1 on ${ground}`);
    return w;
  };
  const colours = {
    ground,
    grid,
    zero: walked(muted, NON_TEXT_CONTRAST_MIN, "the zero line"),
    connector: walked(mix(ground, ink, 0.45), NON_TEXT_CONTRAST_MIN, "a connector"),
    total: walked(muted, NON_TEXT_CONTRAST_MIN, "a total"),
    step: walked(accent, NON_TEXT_CONTRAST_MIN, "a step"),
    text: {
      eyebrow: walked(registers.eyebrow.fill ?? accent, TEXT_CONTRAST_MIN, "the eyebrow"),
      title: walked(registers.display.fill ?? ink, TEXT_CONTRAST_MIN, "the title"),
      name: walked(ink, TEXT_CONTRAST_MIN, "a name"),
      axis: walked(muted, TEXT_CONTRAST_MIN, "a muted word"),
      total: walked(ink, TEXT_CONTRAST_MIN, "a total"),
      step: walked(accent, TEXT_CONTRAST_MIN, "a step's value"),
    },
  };

  const rule = direction.stroke?.rule ?? 1;
  const props = {
    frame: stage,
    registers: { display: titleCard.register, eyebrow: registers.eyebrow, value, axis, source: sourceRegister },
    titleCard,
    credit: { ...credit, at: creditAt },
    colours,
    baseline,
    unit,
    barW,
    slots,
    plot: { left, right },
    stack: STACK,
    opening: subject.opening,
    closing: subject.closing,
    members,
    steps,
    ticks: tickLines,
    years,
    counts,
    totalGap,
    stepLabels,
    bracket,
    strokes: { grid: rule * k, zero: rule * k * 1.4, seam: rule * k * 2.5, connector: rule * k * 1.4, dash: [2 * k, 3 * k], bracket: rule * k * 1.4 },
    halo: { value: haloOf(value, k), axis: haloOf(axis, k) },
    states,
    timing: WATERFALL_VIDEO_TIMING,
  };
  return { id, direction, props, report: { k, titleForm: titleCard.form, sourceForm: credit.form, unit: unit.toFixed(3), slotW: slotW.toFixed(1) } };
}
