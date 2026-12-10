// The craft step's kit choice and its sticky fallback (plan KTD10). A beat starts on the gesture kit when one is
// offered; when its craft attempts fail, the fallback is recorded in the beat's .harness/fallback.json, the
// gesture-shaped beat.mjs is removed, and the beat continues on the per-type kit — on this pass and every later
// one. Measurement runs turn the fallback off (SPLASH_GESTURE_FALLBACK=0) so they judge the gesture kit alone.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import {
  type AdapterOptions,
  adapterFor,
  familyOf,
  gestureKit,
  perTypeKit,
} from "./adapters.ts";
import { REGION_MEMBERS } from "../craft/_shared/regions.mjs";

export interface CraftKitOptions extends AdapterOptions {
  fallback?: boolean;
}

const marker = (beatDir: string) => join(beatDir, ".harness", "fallback.json");

/** The kit this beat crafts on now, and whether a failed gesture craft may fall back. */
export function craftKit(
  beatDir: string,
  chosen: string,
  format: string,
  {
    fallback = process.env.SPLASH_GESTURE_FALLBACK !== "0",
    ...options
  }: CraftKitOptions = {},
): { kit: string | null; gestures: boolean; fallbackAllowed: boolean } {
  // A fallback that failed too put the gesture beat back (restoreGestureBeat): the gesture kit, and no second fallback.
  if (existsSync(marker(beatDir)) && JSON.parse(readFileSync(marker(beatDir), "utf8")).restored) {
    const kit = adapterFor(chosen, format, options);
    return { kit, gestures: kit !== null && kit === gestureKit(chosen, format, options), fallbackAllowed: false };
  }
  if (existsSync(marker(beatDir)))
    return {
      kit: perTypeKit(chosen, format, options),
      gestures: false,
      fallbackAllowed: false,
    };
  const kit = adapterFor(chosen, format, options);
  const gestures = kit !== null && kit === gestureKit(chosen, format, options);
  return {
    kit,
    gestures,
    fallbackAllowed:
      gestures && fallback && perTypeKit(chosen, format, options) !== null,
  };
}

/** Records the fallback, removes the gesture-shaped beat.mjs, and returns the per-type kit to continue on. */
export function recordFallback(
  beatDir: string,
  chosen: string,
  format: string,
  {
    from,
    refusal,
    ...options
  }: AdapterOptions & { from: string; refusal: string },
): string | null {
  mkdirSync(join(beatDir, ".harness"), { recursive: true });
  const to = perTypeKit(chosen, format, options);
  writeFileSync(
    marker(beatDir),
    `${JSON.stringify({ from, to, refusal, at: new Date().toISOString() }, null, 2)}\n`,
  );
  // The gesture beat is kept: if the per-type kit cannot draw the data either, it comes back (restoreGestureBeat).
  mkdirSync(kept(beatDir), { recursive: true });
  for (const file of ["beat.mjs", "gestures.json"])
    if (existsSync(join(beatDir, file))) copyFileSync(join(beatDir, file), join(kept(beatDir), file));
  rmSync(join(beatDir, "beat.mjs"), { force: true });
  rmSync(join(beatDir, "gestures.json"), { force: true });
  return to;
}

const kept = (beatDir: string) => join(beatDir, ".harness", "gesture-beat");

/**
 * The per-type kit failed too: its fixed choreography may refuse data the gesture kit draws (scrolly/line refuses a
 * series that only falls). The gesture beat comes back, and the gesture kit to render it with is returned; null when
 * no gesture beat was kept.
 */
export function restoreGestureBeat(beatDir: string): string | null {
  const fallback = fallbackOf(beatDir);
  if (!fallback || !existsSync(join(kept(beatDir), "beat.mjs"))) return null;
  for (const file of ["beat.mjs", "gestures.json"]) {
    rmSync(join(beatDir, file), { force: true });
    if (existsSync(join(kept(beatDir), file))) copyFileSync(join(kept(beatDir), file), join(beatDir, file));
  }
  writeFileSync(marker(beatDir), `${JSON.stringify({ ...fallback, restored: true }, null, 2)}\n`);
  return fallback.from;
}

const COUNTRIES = new Set(Object.values(REGION_MEMBERS).flat());
const EUROPE = new Set(REGION_MEMBERS.Europe);

/**
 * Whether the per-type kit can draw this beat's places. A kit whose contract says "Europe only" cannot take over a beat
 * whose countries are mostly outside Europe (sealed4-el-world-map, Qwen3.5-9B, 2026-11-29: the fallback spent 15 minutes
 * on a camera that could never hold the data). The Europe camera holds its neighbours, so a minority outside is fine.
 */
export function fallbackFits(beatDir: string, kit: string | null): boolean {
  if (!kit || !existsSync(join(kit, "CONTRACT.md"))) return true;
  const contract = readFileSync(join(kit, "CONTRACT.md"), "utf8");
  if (!existsSync(join(beatDir, "data.json"))) return true;
  let rows: unknown[] = [];
  try {
    rows = JSON.parse(readFileSync(join(beatDir, "data.json"), "utf8")).rows ?? [];
  } catch {
    return true;
  }
  const cells = rows.flatMap((r) => (Array.isArray(r) ? r : Object.values(r ?? {}))).map(String);
  // A map keyed on country codes cannot draw subdivisions ("US-AL"): sealed5-us-states-map (Qwen3.5-9B, 2026-11-30)
  // spent 15 minutes on the world-keyed per-type choropleth with rows it could never place.
  const keysCountries = /alpha-3|iso3Of/.test(contract) && !/3166-2|admin1/i.test(contract);
  const subdivisions = new Set(cells.filter((c) => /^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(c)));
  const countryCells = new Set(cells.filter((c) => COUNTRIES.has(c)));
  if (keysCountries && subdivisions.size > countryCells.size) return false;
  if (!/\*\*Europe only\.\*\*/.test(contract)) return true;
  const codes = countryCells;
  if (codes.size === 0) return true;
  return [...codes].filter((c) => !EUROPE.has(c)).length / codes.size <= 0.5;
}

/** The fallback recorded for this beat, if any. */
export function fallbackOf(
  beatDir: string,
): { from: string; to: string; refusal: string } | null {
  return existsSync(marker(beatDir))
    ? JSON.parse(readFileSync(marker(beatDir), "utf8"))
    : null;
}

/**
 * The claim's entities for a gesture kit's craft prompt (plan KTD8): the recorded claim entity and comparison when
 * the storyboard has them, else the journalist's subject and comparison answers — China and the Polish beds record
 * claimShape none, so the recorded fields alone would leave the gestures nothing to serve.
 */
export function claimBlock(meta: Record<string, unknown>): string {
  const lines: string[] = [];
  if (meta.claimEntity)
    lines.push(
      `the claim is about ${meta.claimEntity}${meta.claimVersus ? ` against ${meta.claimVersus}` : ""}`,
    );
  if (meta.claimRatio)
    lines.push(
      `the measure is ${String(meta.claimRatio).replace(" / ", " divided by ")} for every row, not either column alone`,
    );
  if (meta.subject)
    lines.push(`the subject, in the journalist's words: ${meta.subject}`);
  if (meta.comparison)
    lines.push(`the comparison, in the journalist's words: ${meta.comparison}`);
  return lines.length
    ? `Every gesture must serve the takeaway — ${lines.join("; ")}. `
    : "";
}

/** The gestures a gesture kit offers in a format: the family's admissible ones, narrowed to the type's own. */
export async function kitGestures(
  kit: string,
  format: string,
): Promise<{ do: string; meaning: string }[]> {
  const { admissible } = await import("../craft/_shared/gesture-registry.mjs");
  // The kit folder is <format>/<slug>.gestures: its slug names the family whose gestures the contract lists.
  const family = familyOf(basename(kit).replace(/\.gestures$/, "")) ?? "length";
  // A family registers itself (and may narrow the list per type) in its own module: load it when it exists.
  const module = join(
    import.meta.dirname,
    "..",
    "craft",
    "_shared",
    `gesture-family-${family}.mjs`,
  );
  const own = existsSync(module) ? await import(module) : {};
  // A family may register some of its types from a sibling module (gesture-<family>-<part>-family.mjs): load them too.
  const shared = join(import.meta.dirname, "..", "craft", "_shared");
  for (const f of readdirSync(shared).filter(
    (f) => f.startsWith(`gesture-${family}-`) && f.endsWith("-family.mjs"),
  ))
    await import(join(shared, f));
  const slug = basename(kit).replace(/\.gestures$/, "");
  const subset: string[] | undefined = own.gesturesOf?.(slug);
  return admissible(family, format).filter(
    (a: { do: string }) => !subset || subset.includes(a.do),
  );
}

/** A kit's CONTRACT.md as the craft session reads it: a gesture kit's {{GESTURES}} filled from the registry. */
export async function contractText(
  kit: string,
  format: string,
  {
    typedStaging = format === "static",
    beat,
  }: { typedStaging?: boolean; beat?: string } = {},
): Promise<string> {
  // A contract names the proof/ beat its kit was copied from; the story holds no proof/, and the path sent
  // Qwen3.5-9B reading there for thirteen of sixteen calls (gx-proportional-symbol web, 2026-11-13).
  let text = readFileSync(join(kit, "CONTRACT.md"), "utf8").replace(
    /`?proof\/[\w.-]+\/?`?/g,
    "the reference beat",
  );
  // "`beat.example.mjs` (in the folder)" was read as the proof/ folder: sixteen turns of reads there and no beat.mjs
  // (Qwen3.5-9B, gx-proportional-symbol static, 2026-11-13). The folder is the beat's, and it is named.
  if (beat !== undefined)
    text = text
      .replace(
        /`beat\.example\.mjs`( \(in the folder\))?/g,
        `\`beats/${beat}/beat.example.mjs\``,
      )
      .replace(/\((already )?in the folder\)/g, `($1in beats/${beat}/)`);
  // Without the typed tool the gestures stay in beat.mjs; only the check stays code's.
  if (!typedStaging)
    text = text.replace(
      /^> \*\*Staging and check\.\*\*.*$/m,
      "> **Check.** Do not write `check()`: the kit computes it from the recorded claim and data.json. Write `gestures` in beat.mjs as below.",
    );
  // Plan U7: Number(r[col]) reads an empty cell as 0, and the video drew Nevada's missing month at 0%. The snippets
  // read cells with readingOf; its definition stands above the first one, so a beat that copies the snippet has it.
  const firstRead = text.indexOf("readingOf(");
  if (firstRead >= 0) {
    // Inside a fenced block (an odd count of fences before it), above its opening fence; otherwise above its line.
    const inBlock = (text.slice(0, firstRead).match(/```/g) ?? []).length % 2 === 1;
    const at = inBlock ? text.lastIndexOf("```", firstRead) : text.lastIndexOf("\n", firstRead) + 1;
    text =
      text.slice(0, at) +
      'Read every cell with `const readingOf = (v) => (v === null || v === undefined || v === "" || v === "-" ? NaN : Number(v));` — an empty cell is a gap (NaN), never a 0.\n\n' +
      text.slice(at);
  }
  if (!text.includes("{{GESTURES}}")) return text;
  const rows = (await kitGestures(kit, format)).map(
    (a) => `| \`${a.do}\` | ${a.meaning} |`,
  );
  // Plan U6: a note names the row and the words; the kit prints the reading, so a small model never types a figure.
  const placeholders = [
    "",
    "",
    "**Numbers in notes and cards.** Do not type a reading: write a placeholder and the kit prints it from the data, in the story's number format.",
    "`{value}` prints the gesture's own row, `{value:Row}` a named row, `{row}` the gesture's row name, `{delta:RowA,RowB}` RowA minus RowB, signed.",
    'Example: `note: "{row} reached {value}"` prints "Indonesia reached 90%". A typed figure that is not the row\'s reading is refused.',
  ].join("\n");
  return text.replace("{{GESTURES}}", rows.join("\n") + placeholders);
}

/** The refusal for a beat whose beat.mjs was never written names the folder and the next step: Qwen3.5-9B looked for
 *  the worked example under proof/ and skills/ through two attempts (gx-proportional-symbol static, 2026-11-13). */
export function unwrittenBeat(beatDir: string, beat: string): string {
  // The helpers every kit shares (craft/_shared) are no file of the model's: listed, they filled the whole refusal, and
  // Qwen3.5-9B was sent the end of their names (sealed6-gr-summer-maxima, 2026-12-10).
  const shared = new Set(readdirSync(join(import.meta.dir, "..", "craft", "_shared")));
  const held = existsSync(beatDir) ? readdirSync(beatDir).filter((f) => !shared.has(f)).sort() : [];
  const example = held.includes("beat.example.mjs")
    ? `read beats/${beat}/beat.example.mjs (the worked example), then `
    : "";
  return `beat.mjs was never written. beats/${beat}/ holds: ${held.join(", ")}. Next: ${example}write beats/${beat}/beat.mjs with write_file.`;
}

/** The reads every craft makes, made by the harness: Qwen3.5-9B spent sixteen turns re-reading the worked example and
 *  the proof's 60k-character geometry, and never wrote (gx-proportional-symbol web, 2026-11-13). The example comes in
 *  the first message, and the first call it asks for is the write. */
/** The index just past the bracket that closes the one at `open`, skipping strings, template literals and their ${}. */
function closing(src: string, open: number): number {
  const stack: string[] = [];
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    const top = stack.at(-1);
    if (top === "'" || top === '"') {
      if (ch === "\\") i++;
      else if (ch === top) stack.pop();
    } else if (top === "`") {
      if (ch === "\\") i++;
      else if (ch === "`") stack.pop();
      else if (ch === "$" && src[i + 1] === "{") (stack.push("${"), i++);
    } else if (ch === "'" || ch === '"' || ch === "`") stack.push(ch);
    else if (ch === "{" || ch === "[" || ch === "(") stack.push(ch);
    else if (ch === "}" || ch === "]" || ch === ")") {
      stack.pop();
      if (!stack.length) return i + 1;
    }
  }
  return -1;
}

/** The example without one top-level property of its default export (`name: [...]` or `name() {...}`), with the comment
 *  lines just above it. Left as it was when the property is not there or does not close. */
function withoutProperty(src: string, name: string): string {
  const head = new RegExp(`^([ \\t]*//[^\\n]*\\n)*[ \\t]*${name}(?:\\s*:\\s*|\\s*\\(\\)\\s*)(?=[\\[{])`, "m").exec(src);
  if (!head) return src;
  const end = closing(src, head.index + head[0].length);
  if (end < 0) return src;
  const after = src.slice(end).replace(/^,?[ \t]*\n/, "");
  return src.slice(0, head.index) + after;
}

/** What the worked example must not show: a recorded staging (static gesture beats) is not in beat.mjs, and a gesture
 *  beat's check is the kit's. */
export function exampleStrip(gestures: boolean, format: string): { gestures: boolean; check: boolean } {
  return { gestures: gestures && format === "static", check: gestures };
}

/** A session's last refusal, kept for the next session on the same kit (sealed6-syria-refugees-flow, Qwen3.5-9B,
 *  2026-12-10: the second session on the scrolly flow kit was asked to write beat.mjs "from the worked example" and told
 *  it "has not been rendered yet", while it stood refused on "SDN has no English name"; sixteen reads, no record). */
const REFUSAL_FILE = (beatDir: string) => join(beatDir, ".harness", "last-refusal.json");

export function recordCraftRefusal(beatDir: string, kit: string, reason: string | undefined): void {
  const beatFile = join(beatDir, "beat.mjs");
  if (!reason || !existsSync(beatFile)) return void rmSync(REFUSAL_FILE(beatDir), { force: true });
  mkdirSync(join(beatDir, ".harness"), { recursive: true });
  writeFileSync(REFUSAL_FILE(beatDir), JSON.stringify({ kit, reason, beat: readFileSync(beatFile, "utf8") }));
}

/** The refusal the last session on this kit ended on, while beat.mjs is still the file that was refused. */
export function carriedRefusal(beatDir: string, kit: string): string | undefined {
  const beatFile = join(beatDir, "beat.mjs");
  if (!existsSync(REFUSAL_FILE(beatDir)) || !existsSync(beatFile)) return undefined;
  try {
    const kept = JSON.parse(readFileSync(REFUSAL_FILE(beatDir), "utf8"));
    return kept.kit === kit && kept.beat === readFileSync(beatFile, "utf8") ? String(kept.reason) : undefined;
  } catch {
    return undefined;
  }
}

export function craftBriefing(beatDir: string, beat: string, strip: { gestures?: boolean; check?: boolean } = {}, carried?: string): string {
  const file = join(beatDir, "beat.example.mjs");
  if (!existsSync(file)) return "";
  // The example's header names the proof/ beat it was written from; that folder is not in the story, and the path
  // alone sent Qwen3.5-9B listing proof/ for three attempts (gx-proportional-symbol video, 2026-11-13).
  // The kit computes the check, and a recorded staging is not in beat.mjs: an example showing either contradicted the
  // instruction above it (sealed2-fr-europe-lowest run 10, Qwen3.5-9B, 2026-11-25: sixteen reads, no beat).
  let source = readFileSync(file, "utf8");
  if (strip.check) source = withoutProperty(source, "check");
  if (strip.gestures)
    source = withoutProperty(source, "gestures").replace(
      /the(\s+(?:\/\/\s*)?)staging(\s+(?:\/\/\s*)?)is(\s+(?:\/\/\s*)?)the(\s+(?:\/\/\s*)?)`gestures`(\s+(?:\/\/\s*)?)list/g,
      "the$1staging$2is$3recorded$4with record_gestures,$5not written in beat.mjs",
    );
  const example = source
    .trimEnd()
    .replace(/proof\/[\w.-]+/g, "the reference beat");
  return `\n\nbeats/${beat}/beat.example.mjs, the worked example, read for you (do not read it again: it is all the reference the beat needs):\n\`\`\`js\n${example}\n\`\`\`\n${
    carried
      ? `beats/${beat}/beat.mjs already exists — the last attempt on this kit wrote it — and its render was refused: ${carried}\nYour first call is edit_file of beats/${beat}/beat.mjs where that refusal points (read it first if you need its lines), then render_beat; do not write it again from the example.`
      : `Your first call is write_file of beats/${beat}/beat.mjs, this story's own, written from this example, the takeaway and the data summary above.`
  }`;
}

/** The beat's render is newer than its beat.mjs: the file on disk is the one that rendered. After a render and a look,
 *  Qwen3.5-9B read the story's files for twelve turns, each answered "edit where the last refusal points", until the
 *  craft stopped on no new record (gx-proportional-symbol static, 2026-11-13). */
function rendersNow(beatDir: string): boolean {
  const file = join(beatDir, "beat.mjs");
  const renders = join(beatDir, "renders");
  if (!existsSync(file) || !existsSync(renders)) return false;
  const written = statSync(file).mtimeMs;
  return readdirSync(renders).some(
    (f) => f.endsWith(".png") && statSync(join(renders, f)).mtimeMs > written,
  );
}

/** What a craft session's reads are answered with in code: proof/ is not the beat's (the example was written from it
 *  and is all of it the beat needs), the worked example was given in the first message, and an unchanged reread is
 *  sent to the step the beat waits for (gx-proportional-symbol video, Qwen3.5-9B, 2026-11-13: never written; gx-locator
 *  scrolly, Gemma 12B, mvg93, 2026-11-19: written, never rendered, and told to edit "where the last refusal points"). */
const READS_BEFORE_BEAT = 3;

export function craftReads(beatDir: string, beat: string, pending?: () => string | undefined, renderTried?: () => boolean) {
  const next = () =>
    pending?.()
      ? `Next: record_gestures again, with the list your last call sent changed only where its refusal points: ${pending()}`
      : rendersNow(beatDir)
      ? `Next: beats/${beat}/beat.mjs renders as it stands (its render is newer than the file): if the PNG you looked at is right, reply DONE; else edit what is wrong and render_beat again.`
      : existsSync(join(beatDir, "beat.mjs")) && renderTried && !renderTried()
      ? `Next: render_beat (beat "${beat}"): beats/${beat}/beat.mjs is written and has not been rendered yet.`
      : existsSync(join(beatDir, "beat.mjs"))
        ? `Next: edit beats/${beat}/beat.mjs where the last refusal points, then render_beat (beat "${beat}").`
        : `Next: write_file of beats/${beat}/beat.mjs, this story's own, from the worked example in your first message.`;
  // sealed2-fr-europe-lowest run 10 (Qwen3.5-9B on Osaurus, 2026-11-25): sixteen reads and listings, each answered with
  // the write it owed, and no beat. Before the beat exists a few reads are answered; past them the write is the call.
  let readsBeforeBeat = 0;
  const readGate = () =>
    existsSync(join(beatDir, "beat.mjs")) || ++readsBeforeBeat <= READS_BEFORE_BEAT
      ? undefined
      : `no more reads before the beat exists: everything beats/${beat}/beat.mjs needs is in your first message (the worked example, the takeaway, the data summary). Your call now is write_file of beats/${beat}/beat.mjs.`;
  // sealed2-wp-europe-map seeded run 15 (Qwen3.5-9B, 2026-11-26): the gate refused and the model read on, sixteen
  // calls, until the same-failure stop. Once it refuses, the next turn holds write_file alone.
  // An answered path asked again before the beat exists is the same loop (sealed2-wp-half-seats seeded, Qwen3.5-9B,
  // 2026-11-26): answered reads do not spend the gate's budget, and three rereads were the same-failure stop.
  const narrowOn = (_tool: string, isError: boolean, text: string) =>
    isError &&
    (text.includes("no more reads before the beat exists") ||
      (text.includes("was already answered above") && !existsSync(join(beatDir, "beat.mjs"))))
      ? { tools: ["write_file"], prompt: `Reads are closed until beats/${beat}/beat.mjs exists, and write_file is the one tool this turn: write beats/${beat}/beat.mjs now, this story's own, from the worked example in your first message.` }
      : undefined;
  return {
    readGate,
    narrowOn,
    readBases: ["skills", "shared"],
    answered: [
      {
        match: /(^|\/)proof(\/|$)/,
        reply: `proof/ is not part of this beat: the worked example in your first message is all of it the beat needs, and the beat's own data is beats/${beat}/data.json. ${next().replace("Next: ", "Next: your call is ")}`,
      },
      {
        match: /(^|\/)CONTRACT\.md$/,
        reply: `CONTRACT.md is your first message, read for you. ${next()}`,
      },
      {
        // sealed2-fr-europe-lowest run 13 (Qwen3.5-9B on Osaurus, 2026-11-25): five reads of these, each refused.
        match: /(^|\/)(PALETTE|DIRECTION|STORYBOARD)\.md$/,
        reply: `the beat's kit reads it itself (the palette and direction at render, the takeaway is in your first message); beats/${beat}/beat.mjs never reads it. ${next()}`,
      },
      {
        match: /beat\.example\.mjs$/,
        reply: `beats/${beat}/beat.example.mjs is in your first message, read for you. ${next()}`,
      },
    ],
    noRereads: async () => next(),
  };
}
