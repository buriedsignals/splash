// Delivery through typed tools. On the 12B the deliver step spent eight calls guessing module paths,
// offered the wrong format, then said it had recorded the journalist's declines without writing
// anything and without materialising the chosen form. Here the code knows the beat's identity,
// format, plan binding and hand-over facts (all already recorded in the story); the model presents
// the forms, asks, and acts only on what the journalist actually answered.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import {
  materialise,
  offerForms,
} from "../../../skills/deliver/scripts/deliver.mjs";
import {
  formatAnotherFormatOffer,
  otherFormatsFor,
  recordFormatAnswer,
} from "../../../skills/deliver/scripts/another-format.mjs";
import {
  formatSubjectOffer,
  otherSubjectsFor,
  recordSubjectAnswer,
} from "../../../skills/deliver/scripts/other-subjects.mjs";
import { parseStoryboard } from "../../../skills/splash/scripts/gate-contract.mjs";
import type { Bases } from "./fs.ts";
import { datedCredit } from "../../craft/_shared/guards.mjs";
import { beatDir } from "./run.ts";
import { assertJournalistOwns, type Dialogue } from "./storyboard.ts";
import { isNegative } from "../closed-answers.ts";

const NEGATIVE =
  /\b(no|non|nein|not now|no thanks?|pas maintenant|nothing else|that's all|none)\b/i;

function identity(bases: Bases, beat: string) {
  // The 12B names the beat loosely ("beat-1", the story slug); a story with one beat has one answer.
  let dir = "";
  try {
    dir = beatDir(bases, beat);
  } catch {}
  if (!dir || !existsSync(join(dir, "BRIEF.md"))) {
    const beats = existsSync(join(bases.storyDir, "beats"))
      ? readdirSync(join(bases.storyDir, "beats")).filter((d) => existsSync(join(bases.storyDir, "beats", d, "BRIEF.md")))
      : [];
    if (beats.length !== 1) throw new Error(`no beat ${JSON.stringify(beat)}; the story's beats are: ${beats.join(", ") || "none"}`);
    dir = join(bases.storyDir, "beats", beats[0]);
  }
  const brief = readFileSync(join(dir, "BRIEF.md"), "utf8");
  const planVersion = Number(/^planVersion:\s*(\d+)/m.exec(brief)?.[1]);
  const findingIds = (/^findingIds:\s*\[(.*)\]/m.exec(brief)?.[1] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const { meta } = parseStoryboard(
    readFileSync(join(bases.storyDir, "STORYBOARD.md"), "utf8"),
  );
  const slotId = basename(dir).split("-")[0];
  const slot = (meta.slots ?? []).find(
    (s: { id: unknown }) => String(s.id) === slotId,
  );
  if (!slot) throw new Error(`no storyboard slot ${slotId} for beat ${beat}`);
  return {
    dir,
    meta: meta as Record<string, any>,
    slot,
    common: {
      storiesRoot: join(bases.root, "stories"),
      storyId: basename(bases.storyDir),
      outputId: basename(dir),
      format: slot.format,
      planVersion,
      findingIds,
    },
  };
}

/** The aria-label of the beat's newest SVG render, decoded, or null. */
export function renderAlt(beatDir: string): string | null {
  const renders = join(beatDir, "renders");
  if (!existsSync(renders)) return null;
  const svgs = readdirSync(renders)
    .filter((f) => f.endsWith(".svg") || f.endsWith(".html"))
    .sort((a, b) => statSync(join(renders, b)).mtimeMs - statSync(join(renders, a)).mtimeMs);
  if (!svgs.length) return null;
  // The beat's own alt is the chart's <desc> (web, whose page labels marks and gesture steps first) or the label of
  // the figure drawn as role="img" (the static <svg>, the scrolly <div>); a video's frames sheet carries only its
  // titled <svg>. Any other aria-label names one part of the chart, never the finding.
  const markup = readFileSync(join(renders, svgs[0]), "utf8");
  const figure = markup.match(/<(?:svg|div|figure)\b[^>]*\brole="img"[^>]*>/)?.[0];
  const label =
    markup.match(/<desc>([^<]+)<\/desc>/)?.[1] ??
    figure?.match(/\baria-label="([^"]+)"/)?.[1] ??
    markup.match(/<svg\b[^>]*\baria-label="([^"]+)"/)?.[1];
  return label
    ? label.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    : null;
}

const text = (t: string) => ({
  content: [{ type: "text" as const, text: t }],
  details: {},
});

export function deliverTools(bases: Bases, dialogue: Dialogue) {
  const offer = defineTool({
    name: "offer_forms",
    label: "Offer delivery forms",
    description:
      "List the delivery forms this approved beat can be given in. Show them to the journalist, ask which one, and end your turn.",
    parameters: Type.Object({ beat: Type.String() }),
    async execute(_id, { beat }) {
      const { slot, common } = identity(bases, beat);
      const forms = offerForms({ ...common, medium: slot.medium });
      return text(
        forms
          .map(
            (f: {
              id: string;
              label: string;
              gives: string;
              available?: boolean;
            }) =>
              `- ${f.id} — ${f.label}: ${f.gives}${f.available === false ? " (not available here)" : ""}`,
          )
          .join("\n"),
      );
    },
  });

  const make = defineTool({
    name: "materialise",
    label: "Materialise the chosen form",
    description:
      "Build the ONE form the journalist chose (its id, e.g. owned-file). The alt text is the one the beat's render carries; pass alt only if the render has none. Placement, credit, caveat and language come from the storyboard.",
    parameters: Type.Object({
      beat: Type.String(),
      form: Type.String(),
      alt: Type.Optional(Type.String()),
    }),
    async execute(_id, { beat, form, alt }) {
      assertJournalistOwns("form", form.replace(/-/g, " "), {
        ...dialogue,
        lastJournalist: dialogue.lastJournalist.replace(/-/g, " "),
      });
      const { meta, common } = identity(bases, beat);
      const credit = datedCredit(String(meta.credit ?? ""), meta.effectiveDate ? String(meta.effectiveDate) : "", String(meta.language ?? ""));
      // The beat computes its own alt from the data it drew; the 12B's paraphrase described a line
      // chart about "transport stress" for a bar chart of trips.
      const drawnAlt = renderAlt(join(bases.storyDir, "beats", common.outputId));
      if (!drawnAlt && !alt) throw new Error("the render carries no alt text: pass alt, describing what the chart shows");
      await materialise({
        ...common,
        form,
        handover: {
          placement: meta.placement,
          alt: drawnAlt ?? alt,
          credit,
          caveat: meta.limits,
          language: meta.language,
        },
      });
      return text(
        `materialised ${form} into export/${common.outputId}/. Now make the closing offers (offer_closing).`,
      );
    },
  });

  const closing = defineTool({
    name: "offer_closing",
    label: "Offer another format and another subject",
    description:
      "After materialising: show the journalist the two closing offers (this beat in another format; another subject from the article), ask, and end your turn.",
    parameters: Type.Object({ beat: Type.String() }),
    async execute(_id, { beat }) {
      const { slot, meta, common } = identity(bases, beat);
      const formats = otherFormatsFor({
        medium: slot.medium,
        deliveredFormat: common.format,
        language: meta.language,
      });
      const subjects = await otherSubjectsFor({ storyDir: bases.storyDir });
      return text(
        `${formatAnotherFormatOffer(formats, { beatName: common.outputId, language: meta.language })}\n\n${formatSubjectOffer(subjects, { language: meta.language })}`,
      );
    },
  });

  const recordClosing = defineTool({
    name: "record_closing",
    label: "Record a closing answer",
    description:
      "Record the journalist's answer to one closing offer: offer is 'format' or 'subject'; answer is 'declined' or 'taken'; value names the format or subject taken.",
    parameters: Type.Object({
      beat: Type.String(),
      offer: Type.String(),
      answer: Type.String(),
      value: Type.Optional(Type.String()),
    }),
    async execute(_id, { beat, offer, answer, value }) {
      if (answer === "declined" && !NEGATIVE.test(dialogue.lastJournalist) && !isNegative(dialogue.lastJournalist)) {
        throw new Error(
          `the journalist has not declined: their last message was ${JSON.stringify(dialogue.lastJournalist.slice(0, 160))}. Ask them and end your turn.`,
        );
      }
      if (answer === "taken")
        assertJournalistOwns(offer, value ?? "", dialogue);
      const exportDir = join(bases.storyDir, "export", identity(bases, beat).common.outputId);
      if (offer === "format")
        await recordFormatAnswer({ exportDir, answer, format: value });
      else if (offer === "subject")
        await recordSubjectAnswer({ exportDir, answer, subject: value });
      else
        throw new Error(
          `offer is "format" or "subject", not ${JSON.stringify(offer)}`,
        );
      return text(`recorded the ${offer} offer as ${answer}.`);
    },
  });

  return { offer, make, closing, recordClosing };
}
