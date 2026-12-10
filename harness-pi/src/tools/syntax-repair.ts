/**
 * A beat.mjs that does not parse, repaired by the parser itself: each pass reads the first error's position, tries a
 * few small edits there, and keeps one only if the file then parses (or the error moves later). A repair is written
 * only when the whole file parses. The edits are the slips the students made in the 2026-11-21 repair replay — a
 * call left open before ";", an object the file ends inside, a space before a regex's flags, cp1252 mojibake, a
 * stray backtick — each with one value that works, so code writes it instead of a turn of the model (Tom: code
 * before model). Prose written outside a string has no such value: it is left to the model.
 */

type Failure = { message: string; offset: number; line: number };

const transpiler = new Bun.Transpiler({ loader: "js" });

function failure(text: string): Failure | null {
  try {
    transpiler.transformSync(text);
    return null;
  } catch (error) {
    // Several errors arrive as one AggregateError whose .errors holds each; the first is where to repair.
    const e = ((error as { errors?: unknown[] })?.errors?.[0] ?? error) as {
      message?: string;
      position?: { offset?: number; line?: number };
    };
    // Bun counts the offset in UTF-8 bytes: after a Greek or accented character a repair landed characters early.
    const bytes = e?.position?.offset ?? -1;
    return {
      message: String(e?.message ?? error),
      offset: bytes < 0 ? -1 : Buffer.from(text, "utf8").subarray(0, bytes).toString("utf8").length,
      line: e?.position?.line ?? 0,
    };
  }
}

// cp1252's 0x80–0x9F glyphs, back to their bytes.
const CP1252: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  ƒ: 0x83,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  ˆ: 0x88,
  "‰": 0x89,
  Š: 0x8a,
  "‹": 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "˜": 0x98,
  "™": 0x99,
  š: 0x9a,
  "›": 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
};
const BYTE = /[\u0080-ÿ€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]{2,}/g;

/** UTF-8 read as cp1252 ("â€¯" for a narrow no-break space): each run that decodes as UTF-8 is decoded. */
export function unMojibake(text: string): string {
  return text.replace(BYTE, (run) => {
    const bytes = Uint8Array.from(
      [...run].map((c) => CP1252[c] ?? c.charCodeAt(0)),
    );
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return run;
    }
  });
}

/** The openers left unclosed at the end of the text, skipping strings, templates and comments. */
function openers(text: string): string[] {
  const stack: string[] = [];
  const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/")
      i = text.indexOf("\n", i) < 0 ? text.length : text.indexOf("\n", i);
    else if (c === "/" && text[i + 1] === "*")
      i =
        text.indexOf("*/", i + 2) < 0
          ? text.length
          : text.indexOf("*/", i + 2) + 1;
    else if (c === '"' || c === "'" || c === "`") {
      for (i++; i < text.length && text[i] !== c; i++)
        if (text[i] === "\\") i++;
    } else if (pairs[c]) stack.push(pairs[c]);
    else if (c === ")" || c === "]" || c === "}") stack.pop();
  }
  return stack;
}

type Edit = { text: string; did: string };

function candidates(text: string, at: Failure): Edit[] {
  const out: Edit[] = [];
  const lines = text.split("\n");
  const row = at.line - 1;
  const line = lines[row] ?? "";

  // A const the beat assigns again: the declaration becomes let, its one value that works (sealed6-pl-exports-partners,
  // Qwen3.5-9B, 2026-12-10: two reassigned consts ended the gesture craft on its 15-minute cap).
  const constant = at.message.match(/This assignment will throw because "([\w$]+)" is a constant/)?.[1];
  if (constant) {
    const declared = new RegExp(`(^|[^\\w$.])const(\\s+${constant.replace(/\$/g, "\\$")}\\s*=)`, "m");
    if (declared.test(text))
      out.push({ text: text.replace(declared, "$1let$2"), did: `declared ${constant} with let: the beat assigns it again` });
  }

  // The beat written twice (a draft, then the whole beat): its imports start again; the copy without
  // `export default` goes, else the first — the rule guards.mjs's refusal names (gx-dumbbell replay, 2026-11-22).
  if (/has already been declared$/.test(at.message)) {
    const seen = new Set<string>();
    const again = lines.findIndex((l) => {
      const t = l.trim();
      if (!t.startsWith("import ")) return false;
      if (seen.has(t)) return true;
      seen.add(t);
      return false;
    });
    if (again > 0) {
      const exports = (part: string[]) =>
        part.some((l) => /^export default\b/.test(l.trim()));
      const keepFirst =
        exports(lines.slice(0, again)) && !exports(lines.slice(again));
      const kept = keepFirst ? lines.slice(0, again) : lines.slice(again);
      out.push({
        text: `${kept.join("\n").replace(/\s*$/, "")}\n`,
        did: keepFirst
          ? `removed lines ${again + 1}–${lines.length}: a second copy of the beat`
          : `removed lines 1–${again}: a draft copy of the beat, kept the one with export default`,
      });
    }
  }

  // A regex written "/[…]/ g": the flags belong against the slash.
  const flagged = line.replace(/\/\s+([dgimsuy]+)(?=\s*[,);])/, "/$1");
  if (flagged !== line)
    out.push({
      text: [...lines.slice(0, row), flagged, ...lines.slice(row + 1)].join(
        "\n",
      ),
      did: `line ${at.line}: wrote the regex's flags against its closing slash`,
    });

  // A closer the parser expects where punctuation stands ("f(g(1);"): written at that spot.
  const closer = /^Expected "([)\]}])" but found "([;,)\]}])"/.exec(at.message);
  if (closer && at.offset >= 0)
    out.push({
      text: text.slice(0, at.offset) + closer[1] + text.slice(at.offset),
      did: `line ${at.line}: added "${closer[1]}" before "${closer[2]}"`,
    });

  // One closer too many ("Number(x)) })", sealed6-ca-electricity-mix, Qwen3.5-9B, 2026-12-09): the parser meets a closer
  // where another belongs; removing the one it found is tried, kept only if the file then parses or gets further.
  const stray = /^Expected "[^"]*" but found "([)\]}])"/.exec(at.message);
  if (stray && at.offset >= 0 && text[at.offset] === stray[1])
    out.push({
      text: text.slice(0, at.offset) + text.slice(at.offset + 1),
      did: `line ${at.line}: removed a "${stray[1]}" too many`,
    });

  // The file ends inside an open object or call: its closers, in order.
  if (/end of file/.test(at.message)) {
    const tail = openers(text).reverse().join("");
    if (tail) {
      const body = text.replace(/[\s,]*$/, "");
      out.push({
        text: `${body}\n${tail};\n`,
        did: `added "${tail};" at the end: the file ended inside an open block`,
      });
      out.push({
        text: `${body}\n${tail}\n`,
        did: `added "${tail}" at the end: the file ended inside an open block`,
      });
    }
  }

  // A stray backtick on this line or the few before it left a template open across the next lines.
  for (let r = row; r >= Math.max(0, row - 4); r--) {
    const l = lines[r] ?? "";
    for (
      let k = l.lastIndexOf("`");
      k >= 0;
      k = k ? l.lastIndexOf("`", k - 1) : -1
    ) {
      const without = l.slice(0, k) + l.slice(k + 1);
      out.push({
        text: [...lines.slice(0, r), without, ...lines.slice(r + 1)].join("\n"),
        did: `line ${r + 1}: removed a stray backtick`,
      });
      if (k === 0) break;
    }
  }
  return out;
}

export function repairSyntax(
  original: string,
): { text: string; did: string[] } | null {
  if (!failure(original)) return null;
  const did: string[] = [];
  let text = original;
  const decoded = unMojibake(text);
  if (decoded !== text) {
    text = decoded;
    did.push("decoded mojibake (UTF-8 read as cp1252) back to its characters");
  }
  for (let pass = 0; pass < 6; pass++) {
    const at = failure(text);
    if (!at) return { text, did };
    let progress: Edit | null = null;
    let fixed: Edit | null = null;
    for (const edit of candidates(text, at)) {
      const next = failure(edit.text);
      if (!next) {
        fixed = edit;
        break;
      }
      if (!progress && next.offset > at.offset + 1) progress = edit;
    }
    const chosen = fixed ?? progress;
    if (!chosen) return null;
    text = chosen.text;
    did.push(chosen.did);
  }
  return failure(text) ? null : { text, did };
}
