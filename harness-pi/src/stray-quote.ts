// A beat.mjs that fails to parse only because one line holds a lone quote (the 12B's closing "`" after "};",
// sealed6-gr-summer-maxima web, 2026-12-03): the line is dropped by the harness, never sent back to the model.
const transpiler = new Bun.Transpiler({ loader: "js" });

const parses = (source: string) => {
  try {
    transpiler.transformSync(source);
    return true;
  } catch {
    return false;
  }
};

/** The source without its one stray quote line and that line's number, or undefined when nothing so simple fixes it. */
export function withoutStrayQuoteLine(source: string): { source: string; line: number } | undefined {
  if (parses(source)) return undefined;
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*[`'"]\s*$/.test(lines[i]!)) continue;
    const fixed = [...lines.slice(0, i), ...lines.slice(i + 1)].join("\n");
    if (parses(fixed)) return { source: fixed, line: i + 1 };
  }
  return undefined;
}
