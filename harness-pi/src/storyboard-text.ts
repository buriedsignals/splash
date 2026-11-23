// The storyboard's skill text, cut to the step in progress (realignment plan 1.1, Tom REMI §9 "cut skills to the
// task"). The storyboard session used to carry skills/storyboard/SKILL.md and references/exchange.md whole: 72.7 KB,
// about a third of the 65,536 window, and the fold point was raised to make room. Now the system prompt carries a
// fixed core (the gate rule, the two-readers rule, the exchange's opening and its discipline), and each movement's
// section of exchange.md arrives once, with the record result or first message that opens that movement. The skill
// files are read, never edited: the cut lives here.

/** The `## ` section of a markdown file whose heading starts with `prefix`, through its `###` subsections. */
export function section(markdown: string, prefix: string): string {
  const lines = markdown.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`## ${prefix}`));
  if (start < 0) throw new Error(`no "## ${prefix}" section`);
  const end = lines.findIndex((l, i) => i > start && /^#{1,2} /.test(l));
  return lines
    .slice(start, end < 0 ? undefined : end)
    .join("\n")
    .trimEnd();
}

/** Everything before the first `## ` heading. */
function preamble(markdown: string): string {
  const lines = markdown.split("\n");
  const first = lines.findIndex((l) => l.startsWith("## "));
  return lines
    .slice(0, first < 0 ? undefined : first)
    .join("\n")
    .trim();
}

/** The fixed part of the storyboard system prompt. */
export function storyboardCore(skill: string, exchange: string): string {
  return [
    section(skill, "Stop at every human gate"),
    section(skill, "The one rule"),
    preamble(exchange),
    section(exchange, "Discipline of the exchange"),
    "The exchange's text for each movement arrives with the step that opens it, after a record or in the first message. Follow the one in front of you.",
  ].join("\n\n---\n\n");
}

/**
 * The exchange movements (the numbered `##` headings of exchange.md) the first open gap belongs to. The gaps are the
 * strings `gapsForModel` and the record tools' status give the model; none means the core is enough.
 */
export function movementsFor(gap: string): string[] {
  if (/STORYBOARD\.md does not exist/.test(gap)) return ["①", "②"];
  if (
    /^(takeaway|grounding) is missing|claim(Shape|Column|Entity|Direction)?\b/.test(
      gap,
    )
  )
    return ["②"];
  if (
    /^(subject|comparison|limits|placement|credit|effectiveDate) is missing/.test(
      gap,
    )
  )
    return ["③"];
  if (/^no slot/.test(gap)) return ["④", "⑤"];
  if (/survey of other subjects/.test(gap)) return ["④"];
  if (/format is missing|reachable/.test(gap)) return ["⑥"];
  if (/size is missing/.test(gap)) return ["⑦"];
  if (/^reference is missing/.test(gap)) return ["⑧"];
  if (
    /intent is missing|no narrow intent|no treatment chosen|nothing chosen|interaction is missing|producer is missing|Datawrapper/.test(
      gap,
    )
  )
    return ["⑩"];
  return [];
}

/**
 * The exchange text for the step the first gap opens, once per movement: `delivered` holds what this session was
 * already given, and is updated. Empty when the step is one already delivered or needs none.
 */
export function stepText(
  exchange: string,
  firstGap: string | undefined,
  delivered: Set<string>,
): string {
  const fresh = movementsFor(firstGap ?? "").filter((m) => !delivered.has(m));
  for (const m of fresh) delivered.add(m);
  return fresh.length
    ? `\n\nThe exchange for this step:\n\n${fresh.map((m) => section(exchange, m)).join("\n\n")}`
    : "";
}
