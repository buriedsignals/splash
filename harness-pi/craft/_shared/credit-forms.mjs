// A journalist's credit too long for one line: sealed6-ca-interprovincial-flow's 147 characters (≈180 with its date and
// the basemap's attribution) held no line of the video frame, so the kit set the beat's short form and the table number
// went. Rémy, 2026-12-09: the credit may run on two or three lines, but stays secondary — the kit still seats it only
// where it touches nothing the picture draws. The forms keep their order (the fullest first), each at the fewest lines.

/** The most lines a credit may take (Rémy, 2026-12-09). */
export const CREDIT_LINES_MOST = 3;

/** The measures (shares of the content width) a wrapped credit is tried at, narrowest first. */
const MEASURES = [0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

/**
 * The credit blocks each form of `forms` can be set as, in the forms' order (the fullest first): one line when the form
 * holds one; otherwise its narrowest block at two lines, then at three — a wide two-line credit crossed the land the
 * picture draws and found no open sea (zz-ca-credit-proof, 2026-12-09), a narrower one stands in a corner of it.
 * `creditFor` is the skill's sourceCreditFor; `base` its other arguments.
 */
export function creditForms(creditFor, base, forms) {
  const at = (form, maxLines, measure) => {
    try {
      return creditFor({ ...base, forms: [form], measure, maxLines });
    } catch {
      return null;
    }
  };
  return forms.flatMap((form) => {
    const one = at(form, 1, 1);
    if (one) return [one];
    const wrapped = [];
    for (let lines = 2; lines <= CREDIT_LINES_MOST; lines++) {
      const block = MEASURES.map((m) => at(form, lines, m)).find(Boolean);
      if (block) wrapped.push(block);
    }
    return wrapped;
  });
}
