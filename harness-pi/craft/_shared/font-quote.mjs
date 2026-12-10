// A font-family a browser drops: an unquoted family must be CSS identifiers, so `font-family: Source Sans 3;` (a number
// for its last word) is an invalid declaration and the rule's text falls to the browser's serif (sealed6-pl-exports-
// partners, Qwen3.5-9B, 2026-12-10: the page's body rule, six verify-web failures). Each such family is quoted; quoted
// families, identifiers and generic keywords stand.

const IDENT = /^-?[_a-zA-Z -￿][-_a-zA-Z0-9 -￿]*$/;

const quoted = (family) => {
  const f = family.trim();
  if (!f || /^["']/.test(f) || /^var\(/.test(f)) return family;
  if (f.split(/\s+/).every((word) => IDENT.test(word))) return family;
  const lead = family.match(/^\s*/)[0];
  return `${lead}"${f.replace(/"/g, '\\"')}"`;
};

/** The CSS (a whole page or a sheet) with every family a browser would drop quoted. Stacks already quoted, or encoded in
 * a style attribute (`&quot;`, whose ";" is not the declaration's end), stand. */
export function quoteFontFamilies(css) {
  return String(css).replace(/(font-family:)([^;"'{}<>&]+)(?=[;}<"'])/g, (all, key, stack) => `${key}${stack.split(",").map(quoted).join(",")}`);
}
