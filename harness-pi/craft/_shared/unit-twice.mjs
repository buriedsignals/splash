// A printer that already writes the unit, and the text writing it again after it: the beat's percent() printed
// "48.3 %" and the card wrote `${percent(r.first.share)} %`, so the delivered scrolly read "48.3 % %"
// (sealed6-syria-refugees-flow rerun, Qwen3.5-9B, 2026-12-10).

/** The first figure followed by the same unit twice ("48.3 % %", "12 TWh TWh"), or undefined. */
export function unitTwice(text) {
  const m = String(text).match(/\d(?:[\d.,\s  ]*\d)?[\s  ]*(%|‰|\p{L}+\.?)[\s  ]+\1(?!\p{L})/u);
  return m ? { printed: m[0].trim(), unit: m[1] } : undefined;
}

/** The text with each unit printed once after its figure. */
export function unitOnce(text) {
  let out = text;
  for (let twice = unitTwice(out), k = 0; twice && k < 20; twice = unitTwice(out), k++) {
    const at = twice.printed.lastIndexOf(twice.unit);
    out = out.replace(twice.printed, () => twice.printed.slice(0, at).trimEnd());
  }
  return out;
}
