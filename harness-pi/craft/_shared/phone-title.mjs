// The size a long title takes on a phone, in every web kit (web.mjs's renderBeatWeb).
const PHONE_TITLE = { width: 327, lines: 6, smallest: 20, advance: 0.56 };

/**
 * The direction with its title stepped down on a phone when the journalist's sentence would run past six lines there:
 * nine lines at 32 px pushed the chart off an 812 px window, and no word of it was the student's to cut
 * (sealed6-gr-summer-maxima, Qwen3.5-9B, 2026-12-11). render-web.mjs reads the step from the display register.
 */
export function phoneTitleStep(direction, title) {
  const display = direction?.registers?.display;
  const length = [...String([title].flat()[0] ?? "").replace(/\s+/g, " ").trim()].length;
  if (!display?.size || !length) return direction;
  const { width, lines, smallest, advance } = PHONE_TITLE;
  const from = display.phone ?? display.size;
  // A line ends on a word, so one holds about nine tenths of its width.
  const fits = Math.floor((10 * lines * width * 0.95) / (length * advance)) / 10;
  if (fits >= from || from <= smallest) return direction;
  return { ...direction, registers: { ...direction.registers, display: { ...display, phone: Math.max(smallest, fits) } } };
}
