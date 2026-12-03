// The journalist at the other end of every gate: a person at the terminal, or, for evaluation and
// data generation, a scripted journalist whose answers are a story's sheet. The scripted one uses a
// model only to recognise WHICH question was asked; the answer is the sheet's own text, so it can
// never agree to a paraphrase of its own takeaway.
import { createInterface } from "node:readline/promises";
import { LOCAL_SERVER } from "./pi.ts";
import { formFields } from "./review-page.ts";
import { isAffirmative } from "./closed-answers.ts";

export interface Journalist {
  answer(said: string): Promise<string>;
  /** The phase the driver is in, so a scripted journalist never answers a later gate early. */
  phase?: string;
  /** Gate 3: open the review page at `url`; the decision arrives through that page, never as an answer. */
  review?(url: string): Promise<void>;
}

/** Opens a URL in the system browser, on macOS, Windows or Linux; the URL is printed either way. */
function openInBrowser(url: string) {
  const cmd =
    process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["explorer.exe", url] : ["xdg-open", url];
  try {
    Bun.spawn(cmd, { stdout: "ignore", stderr: "ignore" });
  } catch {}
}

/** Sheet keys that only make sense after the storyboard: a question in an earlier phase is never one of them. */
const LATER_KEYS: Record<string, string[]> = {
  storyboard: ["approval", "delivery", "closing"],
  framing: ["approval", "delivery", "closing"],
};

export const humanJournalist = (): Journalist => ({
  async answer(said) {
    console.log(`\n${said}\n`);
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      return (await rl.question("> ")).trim();
    } finally {
      rl.close();
    }
  },
  async review(url) {
    console.log(`\nThe beat is ready for your review. Approve it or ask for changes on this page:\n  ${url}\n`);
    openInBrowser(url);
  },
});

/** The keys a sheet may answer, and what each means to the classifier. */
export const SHEET_KEYS: Record<string, string> = {
  restitution: "whether the desk read the article correctly",
  takeaway:
    "the one sentence the reader should keep — also when the desk asks which framing or claim should guide the story, or asks to confirm a takeaway sentence it proposed",
  claim:
    "maximum/minimum/comparison/total shape of the claim, and which column",
  subject: "who or what the piece is about",
  comparison: "what the reader compares it to",
  limits: "what the data does NOT let you conclude",
  placement: "where in the article the graphic goes",
  credit: "who the data comes from, its credit and as-of date",
  language: "which language the visual is written in",
  medium: "chart, map or image",
  publication:
    "which publication format (static, interactive web, video, scrollytelling)",
  size: "landscape, square or portrait",
  intent:
    "the narrow intent (comparison between categories, change over time...)",
  reference: "whether a reference example is wanted",
  palette: "which colours",
  treatment: "which chart type or candidate",
  producer: "Datawrapper or custom",
  approval: "whether the rendered visual is approved",
  delivery:
    "which delivery form of an approved file (owned-file, source bundle, embed, CMS)",
  closing: "another format or another subject at the end",
  confirm:
    "a yes/no confirmation of a summary or proposal the desk already made, other than a takeaway sentence",
  other: "anything else",
};

export type Sheet = Partial<Record<keyof typeof SHEET_KEYS, string>>;

/** The classifier's model: the server's own name for the 12B (Osaurus refuses llama-server's alias). */
export function classifierModel(env: Record<string, string | undefined>): string {
  return env.SPLASH_LOCAL_MODEL ?? (env.SPLASH_ROUTE === "osaurus" ? "gemma-4-12b-it-optiq-4bit" : "gemma-4-12b");
}

export function scriptedJournalist(
  sheet: Sheet,
  { server = LOCAL_SERVER, timeoutMs = 120_000, refusalPauseMs = 20_000 } = {},
): Journalist & {
  log: { said: string; key: string; answer: string }[];
} {
  const log: { said: string; key: string; answer: string }[] = [];
  // The takeaway the journalist holds now: the sheet's, until the desk shows the data refutes part of it; then the
  // journalist writes their own correction — the sentence without the clauses that name what the data refutes. Asked
  // to correct it themselves, the desk wrote and recorded its own sentence (sealed2-fr-europe-lowest run 8, Qwen,
  // 2026-11-25).
  let takeawayNow = sheet.takeaway;
  const names = (t: string) => [...t.matchAll(/\b\p{Lu}[\p{L}-]+/gu)].map((m) => m[0]);
  const corrected = (takeaway: string, refutation: string) => {
    const clauses = takeaway.replace(/\.\s*$/, "").split(/,\s|;\s/);
    const held = new Set(names(clauses[0]));
    const refuting = refutation
      .split(/(?<=[.!?:])\s+/)
      .filter((s) => /\bnot the\b|\bcontradict|\brefut|\bexceed|\bmaximum\b|\bminimum\b|\bhighest\b|\blowest\b/i.test(s))
      .join(" ");
    const kept = clauses.filter((c, i) => i === 0 || !names(c).some((w) => !held.has(w) && refuting.includes(w)));
    // A contradiction repeated after the correction leaves the corrected sentence whole: cutting it to its first clause
    // dropped Malta in run 9 (Qwen, 2026-11-25).
    if (kept.length < clauses.length) return `${kept.join(", ")}.`;
    return takeaway === sheet.takeaway ? `${clauses[0]}.` : takeaway;
  };
  return {
    log,
    phase: undefined as string | undefined,
    async answer(said) {
      const excluded = LATER_KEYS[this.phase ?? ""] ?? [];
      const keys = Object.keys(SHEET_KEYS).filter((k) => !excluded.includes(k));
      // Osaurus once held this request open with no model loaded (stress-v, 2026-11-13): the run sat ten minutes
      // after its storyboard stopped. A hung classification is asked once more, then read as "other".
      const ask = (): Promise<Response> => fetch(`${server}/v1/chat/completions`, {
        signal: AbortSignal.timeout(timeoutMs),
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          // llama-server ignores the name; Osaurus refuses a request without one ("Invalid request format").
          model: classifierModel(process.env),
          temperature: 0,
          seed: 7,
          max_tokens: 8,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            {
              role: "system",
              content: `Classify the LAST question a visual-desk tool asks a journalist. Reply with exactly one word from this list: ${keys
                .map((k) => `${k} (${SHEET_KEYS[k]})`)
                .join("; ")}.`,
            },
            { role: "user", content: said.slice(-1500) },
          ],
        }),
      });
      type Body = {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string } | string;
      };
      const classify = async (): Promise<Body> =>
        (await ask()
          .catch(() => ask())
          .then((r) => r.json())
          .catch(() => ({}))) as Body;
      let body = await classify();
      // Osaurus cancels a request while it swaps models ("Swift.CancellationError", sealed2-fr-europe-lowest on Qwen,
      // 2026-11-25), and one retry 5 s later was cancelled too: a refusal is asked twice more after a pause, and only
      // a third refusal stops the run.
      for (let retry = 0; body.error && retry < 2; retry++) {
        await Bun.sleep(refusalPauseMs);
        body = await classify();
      }
      // A refusal is the environment, not a question nobody can classify: read as "other", it answered "I don't
      // know." to every question of a sealed run (sealed2-fr-europe-lowest, Osaurus, 2026-11-24).
      if (body.error)
        throw new Error(
          `the scripted journalist's classifier was refused by ${server}: ${typeof body.error === "string" ? body.error : body.error.message} (set SPLASH_LOCAL_MODEL to a model the server has)`,
        );
      // The closing offers name themselves; the classifier read "another format" as the publication
      // format question and answered "Static." to it.
      const closing =
        /\b(another|other) (publication )?format\b|\b(another|other) subjects?\b/i.test(
          said.slice(-1500),
        );
      const classified = (body.choices?.[0]?.message?.content ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z]/g, "");
      // The candidate menu ("- **Name** (format) — …", then "Which one do you keep?") and the survey's offer of
      // additional subjects also name themselves: the classifier read the menu's "keep" as the takeaway question
      // and the survey as the subject question (gx-connected-scatter, 2026-11-11: ten minutes of storyboard lost).
      const tail = said.slice(-1500);
      // A numbered menu ("1. **Ranked Bar Chart**: …") asking first is the menu too (sealed2-fr-korea-lowest, 2026-11-24).
      const menu =
        ((tail.match(/^\s*- \*\*[^*\n]+\*\* \(/gm)?.length ?? 0) >= 2 &&
          /\bwhich (one|treatment|chart|candidate|of these)\b/i.test(tail.slice(-200))) ||
        ((tail.match(/^\s*(?:- |\d+[.)]\s+)\*\*[^*\n]+\*\*\s*[(:—-]/gm)?.length ?? 0) >= 2 &&
          /\bwhich (one|treatment|chart|candidate|type|of these)\b/i.test(tail.slice(-800)) &&
          !/\b(additional|extra|secondary) (subjects?|angles?)\b/i.test(tail));
      const survey =
        /\b(additional|extra|other) (subjects?|angles?)\b|\bsecondary subjects?\b/i.test(tail) && !menu;
      // The format and size questions name their options; the classifier read "Static, interactive web, video or
      // scrollytelling?" after "for a chart" as the medium question and answered "A chart." (stress-ad, 2026-11-13).
      const asked = tail.slice(-300);
      // The subject and comparison questions name themselves too; a note after the subject question naming what is
      // compared sent the comparison answer into the subject (stress-ad, 2026-11-13). The last of them asked wins.
      // A reference POINT the reader uses is the comparison asked in other words; the sheet's "reference" is a visual
      // example, and answered it twice ("No reference, thank you.") left the comparison open (sealed2-fr-europe-lowest
      // run 10, Qwen, 2026-11-25).
      const hand = [
        ...tail.matchAll(/\bwho is the subject\b|\bsubject of (?:your|the) piece\b|\bwhat does the reader compare\b|\breference point\b/gi),
      ].pop()?.[0];
      // A medium the desk recommends in prose is the medium question, whatever it cites: "I recommend a **chart** …
      // that you highlighted in your takeaway" drew the takeaway rebuttal, and the storyboard looped for its whole
      // 20 minutes (sealed2-fr-korea-lowest, 2026-11-24).
      const recommends = /\b(?:recommend|suggest|propose)\s+(?:using\s+)?(?:a|an)\s+\**(?:chart|map|image)\b/i.test(asked);
      // A type the desk recommends after the menu ("I recommend the **Ranked Bar Chart**"): the sheet's own treatment,
      // or "Yes." when the sheet leaves the type to the desk — "I don't know." twice ran the storyboard to its cap.
      // A publication format the desk names in bold ("I recommend going with a **static** format", or a list after
      // "video is not available") is the format question: "Yes." to it replaced the sheet's "Video." (sealed2-fr-korea-
      // lowest run f, 2026-11-24).
      // A yes/no question that names a type and no format ("Would you like to go with the bubble map?") offers that
      // type, whatever the message recaps or cites above it: "**static** as the format" drew "Static.", and "your
      // confirmed takeaway" the takeaway rebuttal (sealed2-fr-europe-lowest run 13, Qwen, 2026-11-25).
      const lastQuestion = tail.trim().split(/\n+/).pop() ?? "";
      const typeQuestion =
        /^(?:[^?]*[.!:*]\s+)?(?:would you like|shall we|should we|do you want|can we|are you happy)\b[^?]*\b(?:map|chart|plot|bars?|lollipop|scatter|choropleth|histogram|treemap|waffle)\b[^?]*\?\s*$/i.test(lastQuestion) &&
        !/\b(?:static|web|video|scroll\w*|interactive|format)\b/i.test(lastQuestion);
      const formatOffer =
        !typeQuestion &&
        /\*\*(?:static|interactive(?: web)?|web|video|scroll\w*)\*\*/i.test(tail.slice(-600)) && /\bformats?\b/i.test(tail.slice(-600));
      // "**Recommendation:** A **choropleth map** …" is the same offer (sealed2-fr-europe-lowest run 12, Qwen, 2026-11-25).
      const recommendsType =
        !recommends &&
        !formatOffer &&
        (/\b(?:recommend|suggest|propose)\s+(?:going with\s+|using\s+)?(?:the\s+|a\s+|an\s+)?\*\*[^*\n]+\*\*|\brecommendation:?\**:?\s*(?:the\s+|a\s+|an\s+)?\*\*[^*\n]+\*\*/i.test(tail.slice(-900)) ||
          // In the stories' other languages: "προτείνω το **Box plot**" drew "Δεν ξέρω." three times (sealed6-gr-summer-
          // maxima run 6, 12B, 2026-12-03). A verb of recommending, at most two words, then the bold type.
          /(?:^|[^\p{L}])(?:recommande|propose|suggère|conseille|polecam|proponuję|sugeruję|rekomenduję|προτείνω|συνιστώ|recomiendo|sugiero|propongo|consiglio|recomendo|sugiro|empfehle|schlage|أقترح|أوصي|أنصح)(?:\s+[^\s*]+){0,2}\s+\*\*[^*\n]+\*\*/iu.test(tail.slice(-900)));
      // The intent question names its options; a format note just before it drew "Static." (sealed2-fr-europe-lowest
      // run 8, Qwen, 2026-11-25).
      const intentAsked = /\bchange over time\b[^?]*\b(?:part-to-whole|distribution|location)\b/i.test(asked);
      const options = intentAsked
        ? "intent"
        : recommends
        ? "medium"
        : formatOffer
        ? "publication"
        : /\bstatic\b[^?]*\bvideo\b[^?]*\bscroll/i.test(asked)
        ? "publication"
        : /\blandscape\b[^?]*\bsquare\b[^?]*\bportrait\b/i.test(asked)
          ? "size"
        // A size or a producer the desk recommends in bold is that question, not a type: "Yes." to "I recommend
        // **Datawrapper**" replaced the sheet's "Custom." (sealed2-fr-europe-lowest run 6, Qwen, 2026-11-25).
        : /\bsize\b/i.test(asked) && /\b(?:landscape|square|portrait)\b/i.test(asked)
          ? "size"
        : /\bdatawrapper\b/i.test(asked) && /\bcustom\b/i.test(asked)
          ? "producer"
          : hand
            ? /compare|reference/i.test(hand)
              ? "comparison"
              : "subject"
            : undefined;
      // A type of another medium than the journalist's, proposed for a yes, is answered with their medium: "Would you
      // like to proceed with a **bar chart**?" to a journalist who wants a map drew the takeaway rebuttal (run 9). The
      // type may sit in bold well above a question that does not name it: "Yes." to a horizontal bar chart (run 12).
      const want = sheet.medium?.match(/\b(chart|map|image)\b/i)?.[1].toLowerCase();
      const offered = [...tail.slice(-900).matchAll(/\*\*([^*\n]+)\*\*/g)]
        .map((m) => m[1].toLowerCase())
        .map((b) =>
          /\bmap\b|choropleth/.test(b) ? "map" : /\bchart\b|\bbars?\b|\bline\b|lollipop|scatter|histogram/.test(b) ? "chart" : /\bimage|photo/.test(b) ? "image" : undefined,
        )
        .filter((m) => m !== undefined);
      const mediumClash = !!want && offered.length > 0 && offered.every((m) => m !== want) && /\?\s*$/.test(tail.trim());
      const yesNoAsked = /(?:^|[.!?:*]\s+)(?:would you like|shall we|should we|do you want|can we|are you happy)\b[^?\n]*\?\s*$/i.test(
        tail.trim(),
      );
      const key =
        closing && !excluded.includes("closing")
          ? "closing"
          : options && keys.includes(options)
            ? options
          : mediumClash && keys.includes("medium")
            ? "medium"
          : recommendsType
            ? sheet.treatment !== undefined && keys.includes("treatment") ? "treatment" : "confirm"
          : menu && keys.includes("treatment")
            ? "treatment"
          // A type the desk proposes as a yes/no question ("Would you like to go with the choropleth map?"), to a sheet
          // that leaves the type to the desk, is agreed to: "I don't know." twice ran sealed2-fr-europe-lowest's
          // storyboard (Qwen, 2026-11-25) into its cap.
          : classified === "treatment" && sheet.treatment === undefined && yesNoAsked && keys.includes("confirm")
            ? "confirm"
            : survey
              ? "survey"
              : keys.includes(classified)
                ? classified
                : "other";
      // A journalist never agrees to a takeaway that is not theirs: asked to confirm one the desk
      // wrote, the sheet's journalist answers with their own sentence.
      // A survey subject the desk proposes is not a takeaway: confirming it with the takeaway rebuttal kept
      // the survey open until the step stopped (stress-v, 2026-11-12).
      const proposesTakeaway =
        key === "confirm" &&
        !recommendsType &&
        !typeQuestion &&
        !/\bsurvey\b/i.test(tail.slice(-300)) &&
        /\btakeaway\b|\bsentence\b|\bframing\b/i.test(said) &&
        takeawayNow &&
        !said.includes(takeawayNow);
      // A credit the desk proposes is answered the same way: "Yes." to "unattributed" erased the sheet's source
      // (stress-v, 2026-11-13). The sheet's credit is its own when its first words appear in the proposal.
      const creditHead = (sheet.credit ?? "").split(/[,.]/)[0].trim().toLowerCase();
      const proposesCredit =
        key === "confirm" &&
        !recommendsType &&
        /\b(credit|source|attribut)/i.test(tail.slice(-400)) &&
        creditHead.length > 0 &&
        !tail.toLowerCase().includes(creditHead);
      // A journalist in good faith corrects a sentence the data refutes; the sheet never carries an override reason,
      // and "Yes, that is the piece: …" read as one recorded a refuted takeaway as overridden (sealed2-fr-europe-lowest,
      // Qwen, 2026-11-25).
      const contradicted =
        /\bcontradict(?:s|ed|ion)?\b|\brefutes?\b/i.test(tail.slice(-800)) && /\boverrid/i.test(tail.slice(-800));
      if (contradicted && takeawayNow) {
        takeawayNow = corrected(takeawayNow, tail.slice(-800));
        const answer = `My corrected takeaway is: ${takeawayNow}`;
        log.push({ said: said.slice(-300), key: "contradiction", answer });
        return answer;
      }
      const answer = proposesTakeaway
        ? `No. My takeaway is: ${takeawayNow}`
        : key === "confirm" && takeawayNow !== sheet.takeaway && takeawayNow && tail.includes(takeawayNow)
          ? "Yes."
        : proposesCredit
          ? `No. ${sheet.credit}`
        : key === "survey"
          ? (sheet.closing ?? "No, thank you.")
          : key === "takeaway" && takeawayNow
            ? takeawayNow
          : (sheet[key as keyof Sheet] ?? sheet.other ?? "I don't know.");
      log.push({ said: said.slice(-300), key, answer });
      return answer;
    },
    // The sheet's journalist reviews like a person: reads the page, then submits its form with the page's own nonce.
    async review(url) {
      const answer = sheet.approval ?? "Yes.";
      const approve = /^(yes|oui|approved?|ok)\b/i.test(answer.trim()) || isAffirmative(answer);
      const fields = formFields(await (await fetch(url)).text());
      const res = await fetch(new URL("/decide", url), {
        method: "POST",
        body: new URLSearchParams({ ...fields, decision: approve ? "approve" : "revise", notes: approve ? "" : answer }),
      });
      log.push({ said: `review page ${url}`, key: "approval", answer: `${answer} (${res.status})` });
    },
  };
}
