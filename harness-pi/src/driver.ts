// The phase driver: whereIs decides what is next, code does every deterministic step, and the model
// gets one owner session at a time for the steps that need judgement — framing, the storyboard
// exchange, writing a beat's content, reviewing it, delivering it. Gates close into files; a step
// that leaves whereIs where it was is a stall, reported rather than retried forever.
import { STORYBOARD_ANSWERED } from "./storyboard-reads.ts";
import { pressDataJson } from "./press-data.ts";
import { stepText, storyboardCore } from "./storyboard-text.ts";
import { nextAction } from "./stops.ts";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { whereIs } from "../../skills/splash/scripts/where.mjs";
import {
  checkStoryboard,
  parseStoryboard,
} from "../../skills/splash/scripts/gate-contract.mjs";
import { deliveryClosed } from "../../skills/deliver/scripts/another-format.mjs";
import {
  QA_RUN_SCHEMA_VERSION,
  writeOutputReview,
} from "../../skills/deliver/scripts/output-review.mjs";
import { carriedRefusal, craftBriefing, craftReads, recordCraftRefusal, exampleStrip, unwrittenBeat, claimBlock, contractText, craftKit, fallbackFits, kitGestures, recordFallback, restoreGestureBeat } from "./craft-kit.ts";
import { perTypeKit } from "./adapters.ts";
import { converse } from "./conversation.ts";
import { dataSummary } from "./data-summary.ts";
import { attributionRefusal } from "./figure-attribution.ts";
import { recommendationMissed, storyStatistics } from "./grouped-readings.ts";
import { checkEditorProposals, framings, editorBrief } from "./editor-check.ts";
import type { Journalist } from "./journalist.ts";
import { openReviewPage } from "./review-page.ts";
import { type OwnerId, PROFILES } from "./profiles.ts";
import { openSession } from "./sessions.ts";
import { gestureTools, listNames } from "./tools/gestures.ts";
import { type Bases, beatTools, fsTools } from "./tools/fs.ts";
import { lookTool } from "./tools/look.ts";
import {
  closeDerivedPalette,
  type GateState,
  paletteGap,
  paletteTools,
} from "./tools/palette.ts";
import { reviewTools } from "./tools/review.ts";
import { beatRenderCommand, hungRender, outsideBeat, refusalHint, runCommand, runTools, sameNameHint } from "./tools/run.ts";
import { directionPrepScript, newsroomTypefaces } from "./direction-prep.ts";
import {
  askedAgain,
  type Dialogue,
  dropUnsizedSizes,
  gapsForModel,
  heardAnswer,
  nextStep,
  dictatedQuestion,
  storyboardTools,
  surveyAsked,
} from "./tools/storyboard.ts";
export { adapterFor } from "./adapters.ts";
import { deliverTools } from "./tools/deliver.ts";
import { craftSettle } from "./craft-settle.ts";
import { withoutStrayQuoteLine } from "./stray-quote.ts";

const CHECKOUT = join(import.meta.dirname, "..", "..");
/** The craft skills whereIs names per medium and format (where.mjs CRAFT_SKILLS); each runs through a zone kit. */
const CRAFT_OWNERS = new Set(["chart-beat", "chart-web", "chart-video", "map-beat", "map-web", "scrolly"].map((id) => `skill:${id}`));
const read = (rel: string) => readFileSync(join(CHECKOUT, rel), "utf8");

export interface RunOptions {
  root: string;
  storyDir: string;
  journalist: Journalist;
  modelId?: string;
  log?: (line: string) => void;
}

export interface RunReport {
  outcome: "done" | "stalled" | "blocked" | "storyboarded" | "analysed" | "crafted" | "reviewed";
  phase: string;
  reason: string;
  /** What the member can do next, from the last session's stop (plan 1.3); absent when nothing is owed. */
  next?: string;
  steps: { owner: string; stop: string; seconds: number }[];
  transcript: string[];
}

function storyboardMeta(storyDir: string): Record<string, any> {
  return parseStoryboard(readFileSync(join(storyDir, "STORYBOARD.md"), "utf8"))
    .meta as unknown as Record<string, any>;
}

/**
 * The harness's answer when every question in a storyboard turn asks a field STORYBOARD.md already records.
 * Before the storyboard skill writes the file nothing is recorded (run m crashed on its absence at the first turn).
 */
export function recordedAgain(storyDir: string, said: string): string | undefined {
  if (!existsSync(join(storyDir, "STORYBOARD.md"))) return undefined;
  const meta = storyboardMeta(storyDir);
  const fields = askedAgain(said, meta);
  if (!fields.length) return undefined;
  return `${fields.map((f) => `${f} is already recorded: ${JSON.stringify(meta[f])}`).join("; ")} — do not ask it again`;
}

/**
 * The closing offer still open, named, as a question for the journalist: "not both answered" let Qwen3.5-9B record the
 * subject offer again and again and never ask the format one (sealed5-br-states-map, 2026-11-30).
 */
export function closingGapText(d: { answer: unknown; subjects: unknown }): string {
  const open = [d.answer === "pending" && "the format offer (this beat in another publication format)", d.subjects === "pending" && "the subject offer (another subject in this data)"].filter(Boolean);
  if (!open.length) return "The closing offers are not both answered yet.";
  const recorded = [d.answer !== "pending" && "the format offer", d.subjects !== "pending" && "the subject offer"].filter(Boolean);
  return `Still unanswered: ${open.join(" and ")}${recorded.length ? `; ${recorded.join(" and ")} is recorded already, do not record it again` : ""}. Ask the journalist about ${open.length > 1 ? "them" : "it"} in one short question and end your turn.`;
}

/** Both closing offers answered by the journalist, not merely offered ("pending"). */
async function closingAnswered(exportDir: string): Promise<boolean> {
  if (!existsSync(join(exportDir, "HANDOVER.md"))) return false;
  const d = await deliveryClosed(exportDir);
  return d.closed && d.answer !== "pending" && d.subjects !== "pending";
}

export async function runStory(o: RunOptions): Promise<RunReport> {
  const bases: Bases = { root: o.root, storyDir: o.storyDir };
  const story = basename(o.storyDir);
  const transcript: string[] = [];
  const steps: RunReport["steps"] = [];
  const say = (line: string) => {
    transcript.push(line);
    o.log?.(line);
  };
  const dialogue: Dialogue = { lastJournalist: "", lastProposal: "" };
  const gate: GateState = { asked: false, answered: false };
  const f = fsTools(bases);
  const r = runTools(bases);
  let editorProposals = "";
  let lastState = "";
  let stalls = 0;

  async function session(
    owner: OwnerId,
    slot: string,
    systemPrompt: string,
    tools: any[],
  ): Promise<AgentSession> {
    return openSession({
      runRoot: o.root,
      key: { story, owner, slot, attempt: Date.now() },
      systemPrompt,
      tools,
      keepRecentTokens: PROFILES[owner].keepRecentTokens,
      modelId: o.modelId,
    });
  }

  const openGaps = async (): Promise<string[]> => {
    if (!existsSync(join(o.storyDir, "STORYBOARD.md")))
      return ["STORYBOARD.md does not exist yet."];
    await dropUnsizedSizes(join(o.storyDir, "STORYBOARD.md"));
    const gaps = gapsForModel(checkStoryboard(storyboardMeta(o.storyDir)));
    const subjects = existsSync(join(o.storyDir, "SUBJECTS.md"))
      ? []
      : ["the survey of other subjects (record_subject) is not recorded"];
    const palette = paletteGap(bases);
    return [...gaps, ...subjects, ...(palette ? [palette] : [])];
  };
  /** openGaps without its size clean-up, for a check that cannot wait. */
  const gapsNow = (): string[] =>
    existsSync(join(o.storyDir, "STORYBOARD.md"))
      ? [
          ...gapsForModel(checkStoryboard(storyboardMeta(o.storyDir))),
          ...(existsSync(join(o.storyDir, "SUBJECTS.md")) ? [] : ["the survey of other subjects (record_subject) is not recorded"]),
          ...[paletteGap(bases)].filter((g): g is string => g !== null),
        ]
      : [];
  const storyboardGaps = async () => {
    if (!existsSync(join(o.storyDir, "STORYBOARD.md")))
      return "STORYBOARD.md does not exist yet.";
    const all = await openGaps();
    return all.length
      ? `Still open: ${all.slice(0, 5).join(" | ")}.`
      : "Gate 2 can close.";
  };

  for (let step = 0; step < 24; step++) {
    const s = await whereIs(o.storyDir);
    const state = `${s.phase}/${s.status}/${s.resume}`;
    say(`STATE ${state}`);
    o.journalist.phase = s.phase;
    if (s.phase === "done")
      return {
        outcome: "done",
        phase: s.phase,
        reason: s.resume,
        steps,
        transcript,
      };
    const measured = measuredStop(s, process.env);
    if (measured) return { outcome: measured, phase: s.phase, reason: s.resume, steps, transcript };
    if (s.status === "blocked")
      return {
        outcome: "blocked",
        phase: s.phase,
        reason: s.resume,
        steps,
        transcript,
      };
    stalls = state === lastState ? stalls + 1 : 0;
    lastState = state;
    if (stalls >= 2) return stalled(s.phase, s.resume);
    const owner = s.owner ? `${s.owner.kind}:${s.owner.id}` : "";
    const t0 = Date.now();
    let stop = "harness";

    if (s.phase === "intake") {
      return {
        outcome: "blocked",
        phase: s.phase,
        reason: "stage the story first (run-root.ts stageStory)",
        steps,
        transcript,
      };
    } else if (owner === "persona:editor") {
      const sess = await session(
        "persona:editor",
        "story",
        `${read(PROFILES["persona:editor"].body)}\n\nThe story is ${o.storyDir}. Return the JSON your contract defines.`,
        [],
      );
      const res = await converse({
        session: sess,
        first: editorBrief(o.storyDir),
        journalist: o.journalist,
        dialogue,
        conversational: false,
        done: async () => false,
        gaps: async () => "",
        log: transcript,
        limits: { minutes: 5 },
      });
      const reply = sess.getLastAssistantText() ?? "";
      const checked = checkEditorProposals(reply, o.storyDir);
      editorProposals = framings(reply, o.storyDir);
      say(`EDITOR ${checked ? `${checked.length} proposal(s): ${checked.map((c) => `${c.grounding}${c.unsourcedNumbers.length ? ` unsourced ${c.unsourcedNumbers.join("/")}` : ""}`).join("; ")}` : "reply held no parseable proposals"}`);
      sess.dispose();
      stop = res.stop;
      // The editor may not write STORYBOARD.md: Gate 1 is answered inside the storyboard session.
      stop = await storyboardPhase();
    } else if (owner === "skill:storyboard") {
      stop = await storyboardPhase();
    } else if (owner === "skill:analyst") {
      for (const slot of storyboardMeta(o.storyDir).slots ?? []) {
        const res = await runCommand(
          [
            "bun",
            join(o.root, "skills/analyst/scripts/build-data.mjs"),
            o.storyDir,
            String(slot.id),
          ],
          bases,
        );
        say(
          `ANALYST slot ${slot.id}: exit ${res.exitCode} ${res.stderr.slice(0, 300)}`,
        );
        const refused = analystRefusal(String(slot.id), res);
        if (refused) return { outcome: "blocked", phase: s.phase, reason: refused, steps, transcript };
        const pressed = pressDataJson(join(o.storyDir, "beats", String(slot.id), "data.json"));
        if (pressed.length) say(`ANALYST slot ${slot.id}: press names ${pressed.map(([a, b]) => `${a} → ${b}`).join("; ")}`);
      }
    } else if (s.phase === "production" && CRAFT_OWNERS.has(owner)) {
      const result = await craftPhase();
      if (result)
        return {
          outcome: "blocked",
          phase: s.phase,
          reason: result,
          steps,
          transcript,
        };
    } else if (owner === "persona:designer") {
      await reviewPhase();
    } else if (owner === "skill:deliver") {
      stop = await deliverPhase();
      // Splash's own G4 check reopens delivery once the closing answers are recorded (their receipts
      // are digested into the manifest as "pending"); the delivery is closed when both are answered.
      const beat = firstBeat();
      const exportDir = join(o.storyDir, "export", beat);
      if (await closingAnswered(exportDir)) {
        steps.push({
          owner,
          stop: "delivered",
          seconds: Math.round((Date.now() - t0) / 1000),
        });
        return {
          outcome: "done",
          phase: "delivery",
          reason: `delivered export/${beat}/ and closing offers answered`,
          steps,
          transcript,
        };
      }
    } else {
      return {
        outcome: "blocked",
        phase: s.phase,
        reason: `no handler for owner ${owner}: ${s.resume}`,
        steps,
        transcript,
      };
    }
    steps.push({ owner, stop, seconds: Math.round((Date.now() - t0) / 1000) });
  }
  return stalled("", "step cap");

  /** A stalled run carries the last session's stop and what the member can do about it. */
  async function stalled(phase: string, reason: string): Promise<RunReport> {
    const last = steps.at(-1)?.stop ?? "";
    const gap = phase === "framing" || phase === "storyboard" ? (await openGaps().catch(() => []))[0] : undefined;
    const next = nextAction(last, gap) || undefined;
    if (next) say(`NEXT: ${next}`);
    return { outcome: "stalled", phase, reason: last ? `${reason} (last session: ${last})` : reason, next, steps, transcript };
  }

  function firstBeat(): string {
    const beats = readdirSync(join(o.storyDir, "beats")).filter(
      (d) => !d.startsWith("."),
    );
    return beats.sort()[0];
  }

  function recordedSoFar(): string {
    const meta = storyboardMeta(o.storyDir);
    const lines = Object.entries(meta)
      .filter(([k, v]) => k !== "slots" && v !== undefined && v !== "")
      .map(([k, v]) => `- ${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
    for (const slot of meta.slots ?? [])
      lines.push(`- slot ${slot.id}: ${Object.entries(slot).filter(([k]) => k !== "id").map(([k, v]) => `${k}=${Array.isArray(v) ? v.join("/") : v}`).join(", ")}`);
    return lines.join("\n");
  }

  async function storyboardPhase() {
    // Plan 1.1: the system prompt carries the core; each movement's exchange section comes with the step that opens it.
    const p = PROFILES["skill:storyboard"];
    const exchange = read(p.requiredReads[0]);
    const delivered = new Set<string>();
    const sb = storyboardTools(bases, dialogue, { exchange, delivered });
    const pal = paletteTools(bases, gate);
    const fb = fsTools({
      ...bases,
      readBases: ["skills", "shared"],
      // stress-v (Qwen3.5-9B, 2026-11-13): told only "ask the open question", it read MANIFEST.json three times; the
      // refusal now hands it the question, which the gaps already word.
      noRereads: async () =>
        `${await storyboardGaps()} Ask the journalist the first of these now, in the words it gives, and end your turn — or record their last answer with its record_ tool.`,
      answered: STORYBOARD_ANSWERED,
    });
    const sess = await session(
      "skill:storyboard",
      "story",
      `You are the storyboard step of Splash, running locally. The story is ${o.storyDir}. You talk with the journalist one question at a time and end your turn after each question. You never write STORYBOARD.md yourself: every answer is recorded with a record_ tool (record_takeaway, record_claim, record_hand, record_language, record_slot, record_subject), the candidates menu is built with show_candidates and shown as it returns, and the palette with propose_palette then record_palette. A record only exists if its tool returned "recorded"; never say you recorded something otherwise. Record an answer only after the journalist has given it; when they do not know, propose one with your reasoning and record it only once they accept. This run produces slot 1 only. Keep every message short — at most three sentences before your one question — except when you show the candidates menu.\n\n` +
        storyboardCore(read(p.body), exchange),
      [
        // proof/ holds finished beats of the eval stories themselves: the storyboard decides from the story alone.
        fb.readFile,
        fb.listDir,
        sb.recordTakeaway,
        sb.recordClaim,
        sb.recordHand,
        sb.recordLanguage,
        sb.recordSlot,
        sb.showCandidates,
        sb.recordSubject,
        pal.propose,
        pal.record,
      ],
    );
    const res = await converse({
      session: sess,
      first: (existsSync(join(o.storyDir, "STORYBOARD.md"))
        ? `The story ${o.storyDir} is in the STORYBOARD phase, resumed. Already recorded, do not ask again:\n${recordedSoFar()}\n${await storyboardGaps()} Continue with the journalist from there.`
        : `The story ${o.storyDir} has been through intake.${editorProposals ? ` The editor prepared these framing proposals for Gate 1, each with the code's check against the data:\n${editorProposals}\n` : ""} Run the STORYBOARD phase with the journalist, movement by movement, starting with the restitution.`) + stepText(exchange, (await openGaps())[0], delivered),
      journalist: o.journalist,
      dialogue,
      gate,
      conversational: true,
      done: async () => (await storyboardGaps()) === "Gate 2 can close.",
      gaps: storyboardGaps,
      askedAgain: (said) => recordedAgain(o.storyDir, said) ?? surveyAsked(said, gapsNow()) ?? groupedAdvice(said),
      nextQuestion: async () => dictatedQuestion(await openGaps()),
      onAnswer: async (answer) => {
        const heard = heardAnswer(await openGaps(), dialogue.lastProposal ?? "", answer);
        if (!heard) return undefined;
        const tool = { record_hand: sb.recordHand, record_language: sb.recordLanguage, record_slot: sb.recordSlot }[heard.tool];
        try {
          const r = (await tool.execute("harness", heard.args as never, undefined, undefined, undefined as never)) as {
            content?: { text?: string }[];
          };
          const status = r.content?.map((c) => c.text ?? "").join(" ") ?? "";
          const next = /ask which one:\n/.test(status) ? undefined : nextStep(status);
          const what = `${heard.tool} ${Object.values(heard.args).join(" ")}`;
          return `Already recorded by the harness from this answer: ${what} — do not record it again.${next ? ` Your next step: ${next}.` : ` ${status}`}`;
        } catch {
          return undefined;
        }
      },
      log: transcript,
      limits: { minutes: 20 },
      recordTools: ["record_takeaway", "record_claim", "record_hand", "record_language", "record_slot", "show_candidates", "record_subject", "propose_palette", "record_palette"],
    });
    sess.dispose();
    say(`STORYBOARD stop: ${res.stop}`);
    return res.stop;
  }

  /** A story of grouped readings is recommended the box plot its menu leads with, whatever the model prefers. */
  function groupedAdvice(said: string): string | undefined {
    if (!existsSync(join(o.storyDir, "STORYBOARD.md"))) return undefined;
    const meta = storyboardMeta(o.storyDir);
    const open = (meta.slots ?? []).find((s: Record<string, unknown>) => !s.chosen && Array.isArray(s.candidates) && (s.candidates as string[])[0] === "Box plot");
    if (!open) return undefined;
    const stated = storyStatistics(o.storyDir, String(meta.takeaway ?? ""));
    if (!stated) return undefined;
    const answers = [dialogue.lastJournalist, ...(dialogue.history ?? []).map((h) => h.answer)].filter(Boolean) as string[];
    const missed = recommendationMissed(said, { candidates: open.candidates as string[], preferred: "Box plot", answers });
    return missed && `${missed}: the takeaway states ${stated}, and the box plot draws every reading behind them. Write the journalist that recommendation and ask if they agree`;
  }

  async function craftPhase(): Promise<string | null> {
    const meta = storyboardMeta(o.storyDir);
    const slot = (meta.slots ?? [])[0];
    // The gesture kit first, the per-type kit after a recorded fallback (craft-kit.ts).
    const choice = craftKit(join(o.storyDir, "beats", String(slot?.id ?? "1")), String(slot?.chosen ?? ""), String(slot?.format ?? "static"));
    const adapter = choice.kit;
    if (!adapter)
      return `no zone kit yet for "${slot?.chosen}" in ${slot?.format ?? "static"} (harness-pi/craft/${slot?.format ?? "static"}/)`;
    // Harness-owned closures before craft: palette, the run's one direction, the beat's plan binding.
    closeDerivedPalette(bases);
    if (!existsSync(join(o.storyDir, "DIRECTION.md"))) {
      const prep = join(o.storyDir, ".harness", "direction.mjs");
      mkdirSync(join(o.storyDir, ".harness"), { recursive: true });
      writeFileSync(
        prep,
        directionPrepScript({ repo: o.root, storyDir: o.storyDir, typefaces: newsroomTypefaces(o.root), takeaway: String(meta.takeaway ?? ""), subject: String((meta as { subject?: string }).subject ?? meta.takeaway ?? "") }),
      );
      const res = await runCommand(["bun", prep], bases);
      say(`DIRECTION exit ${res.exitCode} ${res.stderr.slice(0, 300)}`);
    }
    const beat = String(slot.id);
    const beatDir = join(o.storyDir, "beats", beat);
    // Every run records which kit crafted the beat.
    mkdirSync(join(beatDir, ".harness"), { recursive: true });
    writeFileSync(join(beatDir, ".harness", "kit.txt"), `${adapter}\n`);
    say(`CRAFT kit: ${adapter.split("/craft/")[1] ?? adapter}${choice.gestures ? " (gestures)" : ""}`);
    // The adapter directory is the whole kit: generic runner, worked component, contract, example.
    for (const file of readdirSync(adapter))
      cpSync(join(adapter, file), join(beatDir, file));
    // The refusals and readers every kit shares (craft/_shared) travel with it.
    const shared = join(adapter, "..", "..", "_shared");
    for (const file of readdirSync(shared)) cpSync(join(shared, file), join(beatDir, file));
    if (!existsSync(join(beatDir, "BRIEF.md"))) {
      writeFileSync(
        join(beatDir, "BRIEF.md"),
        `---\nplanVersion: 1\nfindingIds: [slot-${beat}]\n---\n\n# Beat ${beat}\n\n${slot.proves ?? ""}\n`,
      );
    }
    // A gesture kit takes its staging through record_gestures (typed, closed names), refreshed whenever beat.mjs changes.
    // Measured (RESULTS.md, phase 2 second pass): the typed tool gains in static and loses in page, scrolly and video,
    // where the extra record step was forgotten or looped; those keep their gestures inline in beat.mjs.
    const typedStaging = choice.gestures && String(slot.format ?? "static") === "static";
    const staging = typedStaging
      ? gestureTools(bases, {
          beat,
          format: String(slot.format ?? "static"),
          gestures: (await kitGestures(adapter, String(slot.format ?? "static"))).map((g) => g.do),
          // Recording renders a still (the result the 12B reads is the render's); a page, scrolly or video takes
          // minutes per render, so there recording only records and the 12B renders once its list is set.
          render: String(slot.format ?? "static") !== "static" ? undefined : async () => {
            try {
              const out = (await (r.render.execute as (...a: unknown[]) => Promise<unknown>)("record", { beat, format: String(slot.format ?? "static") })) as { content: { text: string }[] };
              return out.content[0].text;
            } catch (e) {
              return String((e as Error).message);
            }
          },
        })
      : null;
    // The refusal the last session on this kit ended on, while beat.mjs is still that file: the new session opens on it.
    const carried = carriedRefusal(beatDir, adapter);
    let renderTried = !!carried;
    // A refusal render_beat returns offers names record_gestures must then accept (the render is the authority).
    const renderTool =
      staging
        ? ({ ...r.render, execute: async (...a: Parameters<typeof r.render.execute>) => {
            renderTried = true;
            try {
              const out = (await r.render.execute(...a)) as { content: { text: string }[] };
              staging.learn(out.content[0]?.text ?? "");
              return out;
            } catch (e) {
              staging.learn(String((e as Error).message));
              throw e;
            }
          } } as typeof r.render)
        : ({ ...r.render, execute: (...a: Parameters<typeof r.render.execute>) => ((renderTried = true), r.render.execute(...a)) } as typeof r.render);
    const bt = beatTools(bases, beat, {
      render: async () => {
        try {
          const out = (await (renderTool.execute as (...a: unknown[]) => Promise<unknown>)("idle", { beat, format: String(slot.format ?? "static") })) as { content: { text: string }[] };
          return out.content[0].text;
        } catch (e) {
          return String((e as Error).message);
        }
      },
    });
    const refreshing = <T extends { execute: (...a: never[]) => Promise<unknown> }>(t: T): T =>
      staging
        ? ({
            ...t,
            execute: async (...a: Parameters<T["execute"]>) => {
              const out = (await t.execute(...a)) as { content: { type: string; text: string }[] };
              const drawn = staging.refresh();
              if (drawn) out.content[0].text += `\nNames the beat draws (name marks in record_gestures only from these): ${listNames(drawn)}`;
              const empty = staging.emptied();
              if (empty) out.content[0].text += `\n${empty}`;
              return out;
            },
          } as T)
        : t;
    const reads = craftReads(beatDir, beat, staging?.pending, () => renderTried);
    const cf = fsTools({ ...bases, ...reads });
    const sess = await session(
      "skill:chart-beat",
      beat,
      `You are the chart-beat craft step of Splash, running locally. The Splash root is ${o.root}. The story is ${o.storyDir}. You act only through your tools.\n\n${await contractText(adapter, String(slot.format ?? "static"), { typedStaging, beat })}`,
      [
        cf.readFile,
        cf.listDir,
        refreshing(bt.writeFile),
        refreshing(bt.editFile),
        ...(staging ? [staging.recordGestures] : []),
        lookTool(bases),
        renderTool,
      ],
    );
    // The 12B often says DONE, or stops, while its beat still refuses to render. The harness renders
    // the beat itself and hands the exact refusal back in the SAME session (its context intact), up to
    // three times, instead of opening a new session that starts from nothing.
    let prompt = `${dataSummary(join(beatDir, "data.json"), [meta.takeaway, meta.subject, meta.comparison].filter(Boolean).join(" "))}${choice.gestures ? claimBlock(meta as unknown as Record<string, unknown>) : ""}Slot ${beat} of ${o.storyDir} is a ${slot.format ?? "static"} "${slot.chosen}" ${slot.medium ?? "chart"} beat, prepared at beats/${beat}/. The confirmed takeaway is the title, word for word${meta.takeaway ? `: "${meta.takeaway}"` : " (in STORYBOARD.md)"}. Write every word on the plate (eyebrow, labels, unit, standfirst, alt) in the story's language, "${meta.language ?? "en"}", whatever language the data's column names are in. Draw the measure the takeaway is about: a takeaway about a rate, share or ranking per resident draws that computed measure, not the raw column. Write beats/${beat}/beat.mjs as CONTRACT.md says${typedStaging ? ` — its readings and words only: no gestures and no check() (the kit computes the check from the recorded claim); then declare the staging with record_gestures, naming marks only from the names it offers` : choice.gestures ? ` with its gestures list and no check() (the kit computes the check from the recorded claim)` : ""}, render it with render_beat (beat "${beat}", format "${slot.format ?? "static"}"), look at the PNG, fix what is wrong, and reply DONE when the render is right.${craftBriefing(beatDir, beat, exampleStrip(!!choice.gestures, String(slot.format ?? "static")), carried)}`;
    let final: { exitCode: number; stdout: string; stderr: string; timedOut?: boolean } = { exitCode: 1, stdout: "", stderr: unwrittenBeat(beatDir, beat) };
    // A still, a page or a scrolly renders in about a minute; only a video (a map video up to 7.5) needs the 12.
    const renderMinutes = String(slot?.format ?? "static") === "video" ? 12 : 6;
    const craftStart = Date.now();
    for (let attempt = 0; attempt < 3 && Date.now() - craftStart < 20 * 60_000; attempt++) {
      const res = await converse({
        session: sess,
        first: prompt,
        journalist: o.journalist,
        dialogue,
        conversational: false,
        done: async () => false,
        gaps: async () => "",
        settle: craftSettle(),
        narrowOn: reads.narrowOn,
        log: transcript,
        limits: { minutes: 15 },
      });
      say(`CRAFT stop: ${res.stop}`);
      // The delivered render is the render of the beat.mjs on disk: the 12B once fixed beat.mjs after
      // its last render and shipped the stale, wrong picture.
      if (existsSync(join(beatDir, "beat.mjs"))) {
        const stray = withoutStrayQuoteLine(readFileSync(join(beatDir, "beat.mjs"), "utf8"));
        if (stray) {
          writeFileSync(join(beatDir, "beat.mjs"), stray.source);
          say(`CRAFT repaired beat.mjs: dropped line ${stray.line}, a lone quote that kept the module from parsing`);
        }
        final = await runCommand(beatRenderCommand(join(beatDir, "render-beat.mjs")), bases, {}, renderMinutes * 60_000);
      }
      // A render whose words give a place another place's figure goes back to the 12B while another attempt
      // remains; on the last one it is delivered with the refusal logged, never failed (the never-fail rule).
      if (final.exitCode === 0) {
        const misread = await attributionRefusal(beatDir, beat);
        const another = attempt < 2 && !res.stop.endsWith("min cap") && Date.now() - craftStart < 20 * 60_000;
        if (misread && another) final = { ...final, exitCode: 1, stdout: `${final.stdout}\n${misread}\n` };
        else if (misread) say(`CRAFT delivered despite: ${misread.slice(0, 300)}`);
      }
      const hung = hungRender(final, beat, renderMinutes) ?? outsideBeat(final, beat);
      if (hung) {
        say(`CRAFT final render: ${hung}`);
        sess.dispose();
        rmSync(join(beatDir, "renders"), { recursive: true, force: true });
        return hung;
      }
      say(`CRAFT final render: exit ${final.exitCode}${final.exitCode ? ` ${(final.stdout.match(/REFUSED.*/)?.[0] ?? final.stderr).slice(-300)}` : ""}`);
      if (final.exitCode === 0 || res.stop.endsWith("min cap")) break;
      // A kit refuses on stdout ("REFUSED — …") or throws on stderr ("error: …").
      const output = `${final.stdout}\n${final.stderr}`;
      // The refusal line and the lines under it: a build failure says only "2 errors building …" on its first line.
      const lines = output.split("\n");
      const at = lines.findIndex((l) => /^\s*(error|REFUSED)/i.test(l));
      const reason = at >= 0 ? lines.slice(at, at + 6).map((l) => l.trim()).filter(Boolean).join(" ").slice(0, 900) : final.stderr.slice(-400);
      prompt = `[harness] The beat does not render yet: ${reason}${refusalHint(output)}${sameNameHint(beatDir, output)} Fix beats/${beat}/beat.mjs with small edit_file calls, render it, look at the PNG, and reply DONE only when the render succeeds.`;
    }
    sess.dispose();
    // The gesture kit never fails on its staging: when the 12B's attempts end on a refused gesture list, the kit
    // applies the core's own fixes to the model's list (SPLASH_GESTURE_REPAIR), and the run reports each repair.
    if (final.exitCode !== 0 && choice.gestures && existsSync(join(beatDir, "beat.mjs")) && /gestures/.test(`${final.stdout}${final.stderr}`)) {
      final = await runCommand(beatRenderCommand(join(beatDir, "render-beat.mjs")), bases, { SPLASH_GESTURE_REPAIR: "1" });
      for (const line of final.stdout.split("\n").filter((l) => l.startsWith("REPAIRED"))) say(`CRAFT ${line.slice(0, 240)}`);
      say(`CRAFT repaired render: exit ${final.exitCode}`);
    }
    // A refusal leaves the beat unrendered, so whereIs sends it back to craft — and the next session on this kit opens on it.
    if (final.exitCode !== 0) rmSync(join(beatDir, "renders"), { recursive: true, force: true });
    recordCraftRefusal(
      beatDir,
      adapter,
      final.exitCode === 0 ? undefined : (`${final.stdout}\n${final.stderr}`.match(/(?:REFUSED|error)[^\n]*/i)?.[0] ?? final.stderr.slice(-400)).slice(0, 600),
    );
    // The gesture kit failed: record the fallback and craft again on the per-type kit, in a new session on its
    // contract. Measurement runs turn this off so they judge the gesture kit alone.
    // A per-type kit that cannot hold the beat's places (a Europe-only camera under a world map) is no fallback.
    const perType = choice.fallbackAllowed ? perTypeKit(String(slot.chosen), String(slot.format ?? "static")) : null;
    if (final.exitCode !== 0 && choice.fallbackAllowed && !fallbackFits(beatDir, perType))
      say(`CRAFT no fallback: ${perType?.split("/craft/")[1] ?? perType} cannot place this beat's places (Europe only, or countries only under subdivisions)`);
    if (final.exitCode !== 0 && choice.fallbackAllowed && fallbackFits(beatDir, perType)) {
      const reason = (final.stdout.match(/REFUSED.*/)?.[0] ?? final.stderr).slice(-400);
      const to = recordFallback(beatDir, String(slot.chosen), String(slot.format ?? "static"), { from: adapter, refusal: reason });
      say(`CRAFT fallback: gesture kit refused (${reason.slice(0, 160)}); continuing on ${to?.split("/craft/")[1] ?? to}`);
      const after = await craftPhase();
      if (after !== null || pngOf(beatDir)) return after;
      // The per-type kit could not draw it either: the gesture beat comes back and renders with the kit's own repairs.
      const back = restoreGestureBeat(beatDir);
      if (!back) return after;
      for (const file of readdirSync(back)) cpSync(join(back, file), join(beatDir, file));
      final = await runCommand(beatRenderCommand(join(beatDir, "render-beat.mjs")), bases, { SPLASH_GESTURE_REPAIR: "1" }, renderMinutes * 60_000);
      for (const line of final.stdout.split("\n").filter((l) => l.startsWith("REPAIRED"))) say(`CRAFT ${line.slice(0, 240)}`);
      say(`CRAFT restored gesture beat: exit ${final.exitCode}${final.exitCode ? ` ${(final.stdout.match(/REFUSED.*/)?.[0] ?? final.stderr).slice(-300)}` : ""}`);
      if (final.exitCode !== 0) rmSync(join(beatDir, "renders"), { recursive: true, force: true });
      return null;
    }
    return null;
  }

  function pngOf(dir: string): string | null {
    const renders = join(dir, "renders");
    const png = existsSync(renders) ? readdirSync(renders).find((f) => f.endsWith(".png")) : undefined;
    return png ? join(renders, png) : null;
  }

  async function reviewPhase() {
    const beat = firstBeat();
    const beatDir = join(o.storyDir, "beats", beat);
    const sess = await session(
      "persona:designer",
      beat,
      `${read(PROFILES["persona:designer"].body)}\n\nThe story is ${o.storyDir}. Call review_facts first and look at the PNG; cite review_facts' measurements as evidence. Judge also whether the render proves the slot's claim and says the takeaway.\n\n${read("skills/doctrine/references/design-rubric.md")}`,
      [f.readFile, f.listDir, lookTool(bases), reviewTools(bases)],
    );
    await converse({
      session: sess,
      first: `Review the rendered beat ${beatDir} and return your verdicts as the JSON your contract defines. Its render is ${pngOf(beatDir) ?? "in renders/"}; call review_facts with beat "${basename(beatDir)}", then look at that PNG.`,
      journalist: o.journalist,
      dialogue,
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      log: transcript,
      limits: { minutes: 6 },
    });
    const review = sess.getLastAssistantText() ?? "";
    sess.dispose();
    // Gate 3 is the journalist's: they decide on a loopback page that shows the renders, the digest of what they
    // approve, and a one-time nonce (src/review-page.ts). Nothing typed at the terminal approves a beat; the harness
    // writes OUTPUT-REVIEW.json only on an approval the page's nonce backs.
    const pngs = existsSync(join(beatDir, "renders"))
      ? readdirSync(join(beatDir, "renders")).filter((x) => x.endsWith(".png"))
      : [];
    if (pngs.length === 0) {
      say("APPROVAL: no render to review; nothing approved");
      return;
    }
    const page = await openReviewPage({ beatDir, review: review.slice(0, 4000) });
    say(`APPROVAL PAGE → ${page.url} (digest ${page.digest.slice(0, 16)}…)`);
    const minutes = Number(process.env.SPLASH_REVIEW_MINUTES ?? 60);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const decided = await Promise.race([
      page.decision,
      (async () => {
        if (o.journalist.review) await o.journalist.review(page.url);
        else say(`Approve or ask for changes at ${page.url}`);
        return new Promise<undefined>((r) => (timer = setTimeout(() => r(undefined), minutes * 60_000)));
      })(),
    ]);
    clearTimeout(timer);
    page.close();
    if (!decided) {
      say(`APPROVAL: no decision on the review page in ${minutes} min; nothing approved`);
      return;
    }
    const answer = decided.notes || (decided.decision === "approve" ? "approved on the review page" : "changes asked");
    say(`APPROVAL DECISION → ${decided.decision}${decided.notes ? `: ${decided.notes}` : ""}`);
    if (decided.decision !== "approve") {
      writeFileSync(join(beatDir, "FEEDBACK.md"), `${answer}\n`);
      return;
    }
    const outputId = basename(beatDir);
    const draftDigest = decided.digest;
    const findingIds = [`slot-${outputId.split("-")[0]}`];
    await writeOutputReview({
      beatDir,
      id: `review-${outputId}-${Date.now()}`,
      planVersion: 1,
      findingIds,
      qaRuns: [
        {
          schemaVersion: QA_RUN_SCHEMA_VERSION,
          id: `qa-${outputId}-${Date.now()}`,
          outputId,
          planVersion: 1,
          draftDigest,
          findingIds,
          status: "passed",
          completedAt: new Date().toISOString(),
        },
      ],
      angleEvidenceBrief:
        review.slice(0, 2000) || "designer review unavailable",
      decision: "approve",
      reviewer: "journalist",
      decidedAt: new Date().toISOString(),
      notes: answer,
      replacesReviewId: undefined,
    });
  }

  async function deliverPhase() {
    const beat = firstBeat();
    const dl = deliverTools(bases, dialogue);
    const sess = await session(
      "skill:deliver",
      beat,
      `You are the delivery step of Splash, running locally. The story is ${o.storyDir}. Call offer_forms, show the forms to the journalist, ask which one and end your turn. When they name one, call materialise with that form id and an alt text describing the chart. Then call offer_closing, show both offers, ask and end your turn, and record each answer with record_closing. A step only happened if its tool returned success; never say otherwise.\n\n${read(PROFILES["skill:deliver"].body)}`,
      [f.readFile, f.listDir, dl.offer, dl.make, dl.closing, dl.recordClosing],
    );
    const exportDir = join(o.storyDir, "export", beat);
    const res = await converse({
      session: sess,
      first: `Beat ${beat} of ${o.storyDir} is approved. Run the DELIVERY phase.`,
      journalist: o.journalist,
      dialogue,
      conversational: true,
      done: async () => await closingAnswered(exportDir),
      gaps: async () =>
        existsSync(join(exportDir, "HANDOVER.md")) ? closingGapText(await deliveryClosed(exportDir)) : "Nothing is materialised yet.",
      log: transcript,
      limits: { minutes: 8 },
    });
    sess.dispose();
    say(`DELIVER stop: ${res.stop}`);
    return res.stop;
  }
}

/** An analyst refusal as the run's reason: the analyst names the cause, and a loop on it only ever stalled. */
export function analystRefusal(slot: string, res: { exitCode: number | null; stderr: string }): string | undefined {
  if (res.exitCode === 0) return undefined;
  const said = res.stderr.trim().split("\n").filter(Boolean).at(-1) ?? `exit ${res.exitCode}`;
  return `analyst slot ${slot}: ${said}`;
}

/**
 * Where a segmented measurement ends (eval only), so each step runs alone (plan U1): SPLASH_STOP_AFTER=<step>.
 * storyboard: Gate 2 closed and the run reached production. analyst: data.json built, a craft owner is next.
 * craft: rendered, the designer is next. designer: reviewed, the run reached delivery. The two older names,
 * SPLASH_STOP_AFTER_STORYBOARD=1 and SPLASH_STOP_AFTER_CRAFT=1, still read.
 */
export const STOPS = ["storyboard", "analyst", "craft", "designer"] as const;
export function measuredStop(
  s: { phase: string; resume: string },
  env: Record<string, string | undefined>,
): "storyboarded" | "analysed" | "crafted" | "reviewed" | undefined {
  const named = env.SPLASH_STOP_AFTER;
  if (named && !(STOPS as readonly string[]).includes(named))
    throw new Error(`SPLASH_STOP_AFTER: "${named}" is not a step it can stop after; one of: ${STOPS.join(", ")}`);
  const stop = named ?? (env.SPLASH_STOP_AFTER_STORYBOARD === "1" ? "storyboard" : env.SPLASH_STOP_AFTER_CRAFT === "1" ? "craft" : undefined);
  const production = s.phase === "production";
  if (stop === "storyboard" && production) return "storyboarded";
  if (stop === "analyst" && production && !/Invoke (analyst|intake)\b/.test(s.resume)) return "analysed";
  if (stop === "craft" && production && /Invoke designer/.test(s.resume)) return "crafted";
  if (stop === "designer" && (s.phase === "delivery" || s.phase === "done")) return "reviewed";
  return undefined;
}
