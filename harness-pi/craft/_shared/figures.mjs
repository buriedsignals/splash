// The one reader of the figures a text writes. Every guard that compares a written number with the data reads it here:
// six readers had drifted apart, and a Polish title "12 345" (Intl's no-break space) was 12 and 345 to the title check,
// "102 929 212 719,0" two figures to four of them, and "1.234.567,5" to all but one (sealed6-pl-exports-partners,
// Qwen3.5-9B, 2026-12-10, fourteen runs).
//
// Forms read as one figure:
//   1,234,567.5   1 234 567.5            comma or space groups, decimal point
//   1 234 567,5   1.234.567,5            space or point groups, decimal comma
//   1.234.567                            two or more point groups, no decimal (a single "1.234" stays 1.234)
//   12,5  12.5  -3  −3  +4               plain, with a sign written against the digits
// Spaces are any of " ", U+00A0, U+202F, U+2009. An ordinal ("2nd") is not a figure.

const SP = " \\u00a0\\u202f\\u2009";
export const FIGURE = new RegExp(
  "(?<![\\p{L}\\d])([-\\u2212+](?=\\d))?(" +
    // comma or space groups, decimal point; stops only where no further group follows
    `\\d{1,3}(?:[,${SP}]\\d{3})+(?:\\.\\d+)?(?![.,]?\\d|[${SP}]\\d{3}(?!\\d))` +
    // space or point groups, decimal comma
    `|\\d{1,3}(?:[.${SP}]\\d{3})+,\\d+(?![.,]?\\d)` +
    // two or more point groups, no decimal
    "|\\d{1,3}(?:\\.\\d{3}){2,}(?![.,]?\\d)" +
    "|\\d+(?:[.,]\\d+)?" +
    ")(?!\\d|(?:st|nd|rd|th)\\b)",
  "gu",
);

const GROUP_SEP = new RegExp(`^\\d{1,3}([,.${SP}])\\d{3}`);
const GROUPED = new RegExp(`^\\d{1,3}(?:[,.${SP}]\\d{3})+(?:[.,]\\d+)?$`);
const SEPARATORS = new RegExp(`[,.${SP}]`, "g");

/**
 * Every figure a text writes, as written: no figure is left out (years, bases and units are the caller's to judge).
 * `value` carries the sign; `glued` says a letter follows the digits at once ("12Gt", "3D").
 */
export function readFigures(text) {
  const s = String(text ?? "");
  const out = [];
  for (const m of s.matchAll(FIGURE)) {
    const sign = m[1] ?? "";
    const digits = m[2];
    const groupSep = digits.match(GROUP_SEP)?.[1];
    const grouped =
      groupSep !== undefined && GROUPED.test(digits) && (groupSep !== "." || digits.includes(",") || (digits.match(/\./g) ?? []).length >= 2);
    const tail = grouped ? digits.match(/([.,])(\d+)$/) : null;
    const fraction = tail && tail[1] !== groupSep ? tail : null;
    const magnitude = grouped
      ? Number(digits.slice(0, fraction ? -fraction[0].length : undefined).replace(SEPARATORS, "") + (fraction ? `.${fraction[2]}` : ""))
      : Number(digits.replace(",", "."));
    const value = sign === "-" || sign === "−" ? -magnitude : magnitude;
    const decimals = grouped ? (fraction?.[2].length ?? 0) : (digits.split(/[.,]/)[1] ?? "").length;
    const end = m.index + m[0].length;
    out.push({
      raw: sign + digits,
      digits,
      value,
      magnitude,
      decimals,
      sign,
      grouped,
      separator: grouped ? groupSep : digits.includes(",") ? "," : ".",
      decimalMark: fraction?.[1],
      index: m.index,
      start: m.index + sign.length,
      end,
      glued: /^\p{L}/u.test(s.slice(end)),
    });
  }
  return out;
}

/** The magnitudes a text writes, in order: the plain list most guards compare. */
export const figureValues = (text) => readFigures(text).map((f) => f.magnitude);
