// The credit's forms, longest first: the render sets the longest that fits. A form that names only the basemap
// lets a tight frame credit MapTiler and never the data, so every form must keep the data's source.
const BASEMAP = /©|MapTiler|OpenStreetMap|fond de carte|basemap|\(dataviz\)|^\s*source\s*:|[·\s:,]/gi;
const ATTRIBUTION = "© MapTiler © OpenStreetMap";

const namesOnlyBasemap = (form) => form.replace(BASEMAP, "") === "";
const dataName = (form) =>
  form
    .split(/\s·\s/)
    .map((s) => s.replace(/^\s*source\s*:\s*/i, "").trim())
    // A date stamp ("données au 27/10/2026") says when, not whose: it names no data (contour-isoline replay, 2026-11-22).
    .find((s) => s && !namesOnlyBasemap(s) && !/\d{1,2}\/\d{1,2}\/\d{2,4}|\b\d{4}-\d{2}-\d{2}\b/.test(s));

// The data's name from the shortest longer form before it, or undefined when no earlier form names the data.
const nameBefore = (forms, i) =>
  forms
    .slice(0, i)
    .filter((f) => !namesOnlyBasemap(f))
    .map(dataName)
    .filter(Boolean)
    .sort((a, b) => a.length - b.length)[0];

/**
 * A basemap-only form whose data a longer form names takes that name: the fix is known, so code writes it (the
 * professor copied it in the 2026-11-21 repair replay, contour-isoline video). A form no earlier one names the data for
 * is left to refuseBasemapOnlyCredit.
 */
export function creditDataInEveryForm(forms) {
  const out = forms.map((form, i) => {
    const name = namesOnlyBasemap(form) ? nameBefore(forms, i) : undefined;
    if (!name) return form;
    const fixed = `${name} · ${ATTRIBUTION}`;
    console.log(`NOTE — source[${i}]: "${form}" named only the basemap; the frame prints "${fixed}"`);
    return fixed;
  });
  // A name that is a whole method phrase can make the last form too long for any row of sea: a last form that keeps
  // only the phrase's head (up to its first preposition) still names the data (gx-contour-isoline, 2026-11-22).
  const last = out.at(-1);
  const name = last !== forms.at(-1) ? dataName(last) : undefined;
  const head = name?.split(/\s(?:sur|en|dans|de|du|des|par|à|on|in|of|from|by|at)\s|\s\(/)[0].trim();
  if (head && head.length < name.length && head.split(/\s+/).length >= 2) out.push(`${head} · ${ATTRIBUTION}`);
  return [...new Set(out)];
}

export function refuseBasemapOnlyCredit(forms) {
  forms.forEach((form, i) => {
    if (!namesOnlyBasemap(form)) return;
    const name = nameBefore(forms, i);
    const fix = name ? `"${name} · ${ATTRIBUTION}"` : `the data's source, then "${ATTRIBUTION}"`;
    throw new Error(`source[${i}] "${form}" names only the basemap: a frame that sets it credits the map and not the data. Write ${fix}`);
  });
}
