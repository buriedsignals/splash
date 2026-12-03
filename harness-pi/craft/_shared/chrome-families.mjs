// The families a Remotion render hands Chrome.

/**
 * The props as Chrome must read them: every `fontFamily` that is a bare family name, quoted. CSS refuses a bare name
 * with a part that begins with a digit, so `font-family: Source Sans 3` fell back to Times New Roman in every run of
 * a newsroom's faces and the face check cancelled the frame (sealed6-pl-mix-change video, 12B, 2026-12-03). A stack
 * (a comma) or a name already quoted is left as written; resvg, the still's rasteriser, reads the bare name.
 */
export function chromeFamilies(value) {
  if (Array.isArray(value)) return value.map(chromeFamilies);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [
      key,
      key === "fontFamily" && typeof v === "string" && v.trim() && !/[,"']/.test(v) ? `"${v.trim()}"` : chromeFamilies(v),
    ]),
  );
}
