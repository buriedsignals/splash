// One owner session's conversation with the journalist, with the harness standing between them.
// Two rules learned on the 12B live here rather than in a prompt: a turn that claims a record with
// no successful record tool behind it is answered by the harness, and so is a turn that declares
// the phase done while it is not. The journalist never sees those messages.
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { Journalist } from "./journalist.ts";
import { type Dialogue, SLOT_RULE_MARK } from "./tools/storyboard.ts";
import type { GateState } from "./tools/palette.ts";
import { thinkingLevel } from "./sessions.ts";
import { isAffirmative, isNegative, isUnsure, languageNamed } from "./closed-answers.ts";

export interface ConverseOptions {
  session: AgentSession;
  first: string;
  journalist: Journalist;
  dialogue: Dialogue;
  gate?: GateState;
  conversational: boolean;
  /** True once the phase's own file-backed state says the owner has finished. */
  done: () => Promise<boolean>;
  /** What is still open, for the harness to say when the model claims otherwise. */
  gaps: () => Promise<string>;
  limits?: {
    rounds?: number;
    toolCalls?: number;
    minutes?: number;
    sameFailure?: number;
    /** With thinking off, seconds a turn may sit in hidden reasoning before it is cut and asked again. */
    hiddenReasoningSeconds?: number;
    /** Seconds a turn may go from its request to its first word or tool call before it is cut and asked again. */
    silentTurnSeconds?: number;
    /** Seconds a turn may go on after an abort before the session gives up on the provider. */
    abortGraceSeconds?: number;
  };
  log: string[];
  /** The record tools a stalled turn is narrowed to (Spotlight's last-turn narrowing); none narrows nothing. */
  recordTools?: string[];
  /** After each journalist answer: what the harness recorded from it itself, told to the model with the answer. */
  onAnswer?: (answer: string) => Promise<string | undefined>;
  /** The next question the harness can put to the journalist itself, word for word, once it recorded their answer. */
  nextQuestion?: () => Promise<string | undefined>;
  /** What the harness answers instead of the journalist when a turn only asks fields already recorded. */
  askedAgain?: (said: string) => string | undefined;
  /** After each tool call: why the session's work is done though the model has not said so (src/craft-settle.ts). */
  settle?: (tool: string, isError: boolean, text?: string) => string | undefined;
  /** After each tool call: the tools the NEXT turn is narrowed to, and what it is told, ending this turn now. */
  narrowOn?: (tool: string, isError: boolean, text: string) => { tools: string[]; prompt: string } | undefined;
}

export interface ConverseResult {
  rounds: number;
  toolCalls: number;
  stop: string;
  /** Every tool call the harness or a tool refused, whether or not it ended the session. */
  refusals: number;
  /** Turns the provider failed (stopReason "error"), retried or not. */
  providerErrors: number;
}

// Spotlight's watchdog (harness/pi/src/extension.ts PROGRESS_*_RECORD_TURNS, tools/run.ts
// REFUSAL_STREAK): measured there, productive workers took at most 14 model turns to a first record.
/** The provider's error on the last assistant message, if the turn failed there rather than in the model. */
export function providerError(messages: readonly unknown[] | undefined): string | undefined {
  const last = [...(messages ?? [])].reverse().find((m) => (m as { role?: string }).role === "assistant") as
    | { stopReason?: string; errorMessage?: string }
    | undefined;
  return last?.stopReason === "error" ? last.errorMessage || "unknown provider error" : undefined;
}

/** A turn the server cut at the token cap with no tool call: prose that never reached its call (26B, 2026-11-24). */
/** What a call to a tool that does not exist is told: the tools that do, and where a menu comes from. */
export function unknownToolText(name: string, tools: readonly string[]): string {
  const menu = /^(propose|suggest|list|get|choose)_/.test(name)
    ? " A menu is not a tool: ask the journalist the question the open step names, and record their answer with the record tool for it."
    : "";
  return `There is no tool named ${name}.${tools.length ? ` Your tools are: ${tools.join(", ")}.` : ""}${menu}`;
}

export function cappedTurn(messages: readonly unknown[] | undefined): boolean {
  const last = [...(messages ?? [])].reverse().find((m) => (m as { role?: string }).role === "assistant") as
    | { stopReason?: string; content?: { type?: string }[] }
    | undefined;
  return last?.stopReason === "length" && !(last.content ?? []).some((c) => c.type === "toolCall");
}

export const FIRST_RECORD_TURNS = 16;
export const NEXT_RECORD_TURNS = 12;
export const REFUSAL_STREAK = 6;

const CLAIMED_RECORD =
  /\b(I have|I've|I)( now| also| successfully| just)? (recorded|saved|materiali[sz]ed|updated|refined|registered)\b|\bI(?: will|'ll) (?:now )?(?:record|save|note)\b/i;
/** True when a turn says it records something: done ("I have recorded") or promised ("I will record"). */
export const claimsRecord = (said: string) => CLAIMED_RECORD.test(said);
/** The storyboard gate's gap while no slot exists (skills/storyboard/scripts/gate-contract.mjs). */
// The raw gap and the text gapsForModel makes of it, which is what the driver sends: read only raw, neither nudge
// fired in a real run (sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-10).
const NO_SLOT = /no slot: nothing would be produced|no slot yet —/;
const NOTHING_CHOSEN = /slot (\S+): (?:nothing|no treatment) chosen/;
const LANGUAGE_OPEN = /language is missing/;
/** True when the survey of other subjects is the only gap left, in the tool's or the driver's wording. */
const surveyOnly = (gaps: string) => {
  const parts = gaps.replace(/^Still open(?: \(\d+\))?:\s*/, "").replace(/\.$/, "").split(" | ").filter(Boolean);
  return parts.length > 0 && parts.every((p) => /survey of other subjects/.test(p));
};
/** The language tag of an answer: the tag itself, or the language it names (closed-answers.ts). */
export function languageCode(answer: string): string | undefined {
  const tag = answer.trim().match(/^([a-z]{2}(?:-[A-Z]{2})?)\.?$/)?.[1];
  return tag ?? languageNamed(answer);
}
/** The line a built menu follows (storyboard.ts show_candidates). */
const MENU_BUILT = /ask which one:\n/;
const CLAIMED_DONE =
  /\b(complete|completed|finali[sz]ed|closed|ready to move|we are ready|all set)\b/i;

const LOOP_WINDOW = 1200;
const LOOP_REPEATS = 25;
/** True when the text ends in one unit of 1 to 40 characters repeated LOOP_REPEATS times or more, over at least
 * 200 characters: a markdown rule of 25 dashes is not a loop. */
export function isTokenLoop(text: string): boolean {
  for (let n = 1; n <= 40; n++) {
    const need = Math.max(LOOP_REPEATS, Math.ceil(200 / n));
    if (text.length < n * need) continue;
    const unit = text.slice(-n);
    if (!unit.trim()) continue;
    let k = 1;
    while (k < need && text.slice(-(k + 1) * n, -k * n) === unit) k++;
    if (k >= need) return true;
  }
  return false;
}

export async function converse(o: ConverseOptions): Promise<ConverseResult> {
  const limits = {
    rounds: 30,
    toolCalls: 80,
    minutes: 45,
    sameFailure: 3,
    hiddenReasoningSeconds: 90,
    silentTurnSeconds: 300,
    abortGraceSeconds: 60,
    ...o.limits,
  };
  // sealed2-fr-europe-lowest, the 12B on Osaurus (2026-11-24): the silence cut and the time cap both sent their
  // abort and prompt() never returned; the server no longer answered even a five-token request. An abort that
  // does not end the turn within the grace ends the session, labelled, instead of hanging the run.
  let giveUp: ((e: Error) => void) | undefined;
  let grace: ReturnType<typeof setTimeout> | undefined;
  let hung = "";
  const abort = () => {
    void o.session.abort();
    if (giveUp && !grace)
      grace = setTimeout(() => {
        hung = `the provider did not end the turn ${limits.abortGraceSeconds} s after the abort`;
        giveUp?.(new Error(hung));
      }, limits.abortGraceSeconds * 1000);
  };
  const send = async (text: string) => {
    const abandoned = new Promise<never>((_, reject) => (giveUp = reject));
    try {
      await Promise.race([o.session.prompt(text), abandoned]);
    } finally {
      giveUp = undefined;
      clearTimeout(grace);
      grace = undefined;
    }
  };
  // With thinking off, the MLX 12B under Osaurus still opened its thought channel and ran 16,384 hidden tokens
  // (over ten minutes, nothing streamed) in one storyboard turn. llama-server's --reasoning-budget 400 cut that;
  // Osaurus honours no budget (seven request and environment forms tried, 2026-11-08), so the harness cuts it here.
  const reasoningOff = thinkingLevel() === "off";
  let hidden: ReturnType<typeof setTimeout> | undefined;
  let cut = false;
  let cuts = 0;
  // Osaurus runs 18 and 20 (2026-11-09): a turn sent nothing for about thirteen minutes, then its thought channel.
  // The hidden-reasoning cut only arms on that first thought token; this one arms when the request goes out.
  let mute: ReturnType<typeof setTimeout> | undefined;
  let cutSilent = false;
  // gx-dot-strip (the 12B, 2026-11-14): a craft turn streamed "<|channel>thought\n" over and over, 9 196 characters in
  // 454 s, and only the silence cut ended it. The tail of the stream is checked as it grows: a unit of at most 40
  // characters repeated LOOP_REPEATS times in a row is a token loop, cut at once.
  let tail = "";
  let checkedAt = 0;
  let cutLoop = false;
  let turnAt = Date.now();
  const hush = () => {
    clearTimeout(mute);
    mute = undefined;
  };
  // Armed on every model request of the agent loop, not once per prompt: a request after a tool result sent nothing
  // for 774 s, unguarded, because the first message's end had cleared the cut (sealed2-fr-korea-lowest run i).
  // Re-armed on every streamed token too: a stream that stops mid tool call or mid sentence is silence as well.
  const armMute = (fresh = true) => {
    hush();
    if (fresh) turnAt = Date.now();
    mute = setTimeout(() => {
      o.log.push(`HARNESS: silence cut ${limits.silentTurnSeconds} s into the turn, abort sent`);
      cut = cutSilent = true;
      abort();
    }, limits.silentTurnSeconds * 1000);
  };
  const disarm = () => {
    clearTimeout(hidden);
    hidden = undefined;
  };
  let toolCalls = 0;
  let recorded = 0;
  // Turns in a row that went to the journalist with nothing recorded.
  let silent = 0;
  const failures = new Map<string, number>();
  let sameFailure = 0;
  let stop = "";
  let menu = "";
  /** The menu came from a record_slot refusal: the model never showed it, so its prose does not ask it. */
  let menuFromHarness = false;
  let offered = "";
  let everRecorded = false;
  let sinceRecord = 0;
  let refusalStreak = 0;
  let refusals = 0;
  // A record is progress only when it differs from the last one accepted: a 12B recorded one gesture
  // list forty times between renders (G1a, 2026-11-07), and each repeat reset the bound.
  const argsOf = new Map<string, string>();
  let lastRecord = "";
  const handedOver = new Map<string, number>();
  let lastSent = "";
  let harnessAsks = "";
  // The question a refusal of this turn handed over, if any: asked by the harness when the turn then ends with nothing said.
  let turnHanded = "";
  // The slot whose chosen a refusal handed over, for the harness's own yes/no question when the journalist does not know.
  let handedSlot = "1";
  let forced: { tools: string[]; prompt: string } | undefined;
  const off = o.session.subscribe((e) => {
    if (e.type === "turn_start") armMute();
    if (e.type === "message_update" && /^(text|toolcall|thinking)_(start|delta)$/.test(e.assistantMessageEvent?.type ?? "")) armMute(false);
    if (e.type === "message_update" && /^(thinking|text)_delta$/.test(e.assistantMessageEvent?.type ?? "")) {
      tail = (tail + String((e.assistantMessageEvent as { delta?: string } | undefined)?.delta ?? "")).slice(-LOOP_WINDOW);
      if (tail.length - checkedAt >= 200 || tail.length === LOOP_WINDOW) {
        checkedAt = tail.length === LOOP_WINDOW ? LOOP_WINDOW - 200 : tail.length;
        if (isTokenLoop(tail)) {
          o.log.push(`HARNESS: token loop seen ${Math.round((Date.now() - turnAt) / 1000)} s into the turn, abort sent`);
          cut = cutLoop = true;
          abort();
        }
      }
    }
    if (e.type === "message_end") {
      tail = "";
      checkedAt = 0;
    }
    if (e.type === "message_update" && reasoningOff) {
      const t = e.assistantMessageEvent?.type;
      if (t === "thinking_start" && !hidden)
        hidden = setTimeout(() => {
          o.log.push(`HARNESS: hidden reasoning cut ${Math.round((Date.now() - turnAt) / 1000)} s into the turn, abort sent`);
          cut = true;
          abort();
        }, limits.hiddenReasoningSeconds * 1000);
      else if (t === "text_start" || t === "toolcall_start") disarm();
      return;
    }
    if (e.type === "message_end") {
      disarm();
      hush();
    }
    if (e.type === "tool_execution_start") {
      argsOf.set(e.toolCallId, `${e.toolName} ${JSON.stringify(e.args ?? null)}`);
      return;
    }
    if (e.type === "turn_end") {
      sinceRecord++;
      if (!everRecorded && sinceRecord >= FIRST_RECORD_TURNS) stop ||= `no first record in ${FIRST_RECORD_TURNS} model turns`;
      if (everRecorded && sinceRecord >= NEXT_RECORD_TURNS) stop ||= `no new record in ${NEXT_RECORD_TURNS} model turns`;
      if (stop) abort();
      return;
    }
    if (e.type !== "tool_execution_end") return;
    toolCalls++;
    // Pi answers a tool the model invented with "Tool X not found" and nothing else; the text is rewritten before it
    // becomes the tool result, so the model learns which tools exist (propose_formats, read off SKILL.md's function
    // names: Qwen3.5-9B 2026-11-13/20/23, 12B sealed2-fr-europe-lowest 2026-11-24).
    const invented = e.isError ? String(e.result?.content?.[0]?.text ?? "").match(/^Tool (\S+) not found$/)?.[1] : undefined;
    if (invented && e.result?.content?.[0])
      e.result.content[0].text = unknownToolText(invented, ((o.session as { agent?: { state?: { tools?: { name: string }[] } } }).agent?.state?.tools ?? []).map((t) => t.name));
    const out = JSON.stringify(e.result?.content?.[0]?.text ?? "").slice(
      0,
      300,
    );
    o.log.push(`TOOL ${e.toolName}${e.isError ? " ERROR" : ""}: ${out}`);
    // A written file is progress too: a craft session in web, video or scrolly has no record tool, only its beat.
    if (!e.isError && /^(record_|materialise|propose_palette|show_candidates|write_file$|edit_file$)/.test(e.toolName)) {
      recorded++;
      everRecorded = true;
      const call = argsOf.get(e.toolCallId) ?? `unseen ${toolCalls}`;
      if (call !== lastRecord) sinceRecord = 0;
      lastRecord = call;
    }
    // A file written since makes the same record mean something new (the repair loop: fix beat.mjs, record, render).
    if (!e.isError && /^(write_file|edit_file)$/.test(e.toolName)) lastRecord = "";
    const callOf = argsOf.get(e.toolCallId) ?? e.toolName;
    argsOf.delete(e.toolCallId);
    if (e.isError) {
      refusals++;
      if (++refusalStreak >= REFUSAL_STREAK) stop ||= `${REFUSAL_STREAK} tool calls refused in a row`;
    } else refusalStreak = 0;
    // The menu the code recorded is the one the journalist sees, whatever the model's prose says.
    if (!e.isError && (e.toolName === "show_candidates" || (e.toolName === "record_slot" && MENU_BUILT.test(String(e.result?.content?.[0]?.text ?? ""))))) {
      menu = String(e.result?.content?.[0]?.text ?? "").split("ask which one:\n")[1] ?? "";
      menuFromHarness = false;
    }
    // gx-area scrolly delivery (Qwen3.5-9B, 2026-11-15): the forms were listed, the turn ended with no word, and the
    // journalist was sent "" — the list the tool returned is what they are asked to choose from.
    if (!e.isError && /^offer_(forms|closing)$/.test(e.toolName ?? "")) offered = String(e.result?.content?.[0]?.text ?? "");
    if (e.isError && e.toolName === "record_slot" && /harness recorded this menu/.test(String(e.result?.content?.[0]?.text ?? ""))) {
      menu = String(e.result?.content?.[0]?.text ?? "").split("end your turn:\n")[1] ?? "";
      menuFromHarness = true;
    }
    // Counted per signature, not only back to back: a model that interleaves a successful call
    // between identical failures (35 renders of a missing beat.mjs, once) still gets stopped.
    if (e.isError) {
      // The call and its whole refusal: cut to 120 characters, reads of three different missing files under one long
      // proof/ path were one failure three times and ended a craft after 22 s (gx-bullet, Qwen3.5-9B, 2026-11-13).
      // The whole refusal, not the logged 300 characters: a render's refusal comes after its path and the log lines
      // printed before it, and three different refusals shared that prefix (sealed6-syria-refugees-flow, Qwen3.5-9B,
      // 2026-12-10).
      const sig = `${callOf}:${String(e.result?.content?.[0]?.text ?? "")}`;
      failures.set(sig, (failures.get(sig) ?? 0) + 1);
      sameFailure = Math.max(sameFailure, (failures.get(sig) ?? 0) - 1);
    }
    // A refusal that hands over the journalist's question, told twice and still not asked: the harness asks it
    // (sealed-cm-world-fall, 12B: twelve record_hand calls, each with another invented date, none the same failure).
    const refused = e.isError ? String(e.result?.content?.[0]?.text ?? "") : "";
    const handed = refused.match(/ask the journalist "([^"]+)"/)?.[1];
    if (handed) turnHanded = handed;
    const slotOf = refused.match(/slot (\S+?)'s chosen|record_slot (\S+) chosen/);
    if (handed && slotOf) handedSlot = slotOf[1] ?? slotOf[2] ?? "1";
    // The storyboard's per-slot rule already counted its refusals (plan U11): its question is asked on first sight.
    const slotRule = refused.includes(SLOT_RULE_MARK);
    if (handed && ((handedOver.set(handed, (handedOver.get(handed) ?? 0) + 1).get(handed) ?? 0) >= 2 || slotRule) && !harnessAsks) {
      harnessAsks = handed;
      abort();
    }
    const settled = o.settle?.(e.toolName ?? "", !!e.isError, String(e.result?.content?.[0]?.text ?? ""));
    if (settled) stop ||= settled;
    // sealed2-wp-europe-map seeded run 15 (Qwen3.5-9B, 2026-11-26): every read refused with the write it owed, and
    // sixteen more reads in the same turn. A refusal told is not a tool taken away: the turn ends, the next has the write.
    const narrowing = !forced && !stop ? o.narrowOn?.(e.toolName ?? "", !!e.isError, String(e.result?.content?.[0]?.text ?? "")) : undefined;
    if (narrowing) {
      forced = narrowing;
      abort();
    }
    if (toolCalls >= limits.toolCalls) stop ||= "tool-call cap";
    if (sameFailure + 1 >= limits.sameFailure)
      stop ||= `same failure ${limits.sameFailure}x`;
    if (stop) abort();
  });
  const timer = setTimeout(() => {
    stop = `${limits.minutes} min cap`;
    abort();
  }, limits.minutes * 60_000);

  let prompt = o.first;
  let providerErrors = 0;
  let failedInRow = 0;
  let capped = 0;
  let rounds = 0;
  // A stalled step's next turn offers only the record tools: talk cannot be its answer.
  let narrow = false;
  let narrowTo: string[] | undefined;
  try {
    for (; rounds < limits.rounds && !stop; rounds++) {
      const lastRound = rounds === limits.rounds - 1;
      const callsBefore = toolCalls;
      turnHanded = "";
      armMute();
      const keep = narrowTo ?? ((narrow || (lastRound && rounds > 0)) && o.recordTools?.length ? o.recordTools : undefined);
      narrowTo = undefined;
      if (keep) {
        const all = o.session.getActiveToolNames();
        o.session.setActiveToolsByName(all.filter((t) => keep.includes(t)));
        o.log.push(`HARNESS: tools narrowed to ${keep.join(", ")}`);
        try {
          await send(prompt);
        } finally {
          o.session.setActiveToolsByName(all);
        }
      } else await send(prompt);
      narrow = false;
      // A provider failure (server down, context overflow, a request the server rejected) resolves prompt() like a
      // turn that said nothing. Counted as its own form (plan 1.2, REMI §7), never as hidden reasoning: retried as
      // sent, and after sameFailure in a row the session stops on it, labelled with the server's own message.
      const failed = !cut ? providerError(o.session.messages) : undefined;
      if (failed) {
        providerErrors++;
        o.log.push(`PROVIDER ERROR: ${failed}`);
        disarm();
        hush();
        if (++failedInRow >= limits.sameFailure) {
          stop = `provider error ${failedInRow}x: ${failed}`;
          break;
        }
        continue;
      }
      failedInRow = 0;
      if (cut) o.log.push(`HARNESS: aborted turn returned ${Math.round((Date.now() - turnAt) / 1000)} s after it started`);
      disarm();
      hush();
      if (cut) {
        cut = false;
        const why = cutLoop
          ? "repeated the same few characters over and over, a token loop, and was cut"
          : cutSilent
          ? `sent nothing for ${limits.silentTurnSeconds} s, not one token, and was cut`
          : `stayed in hidden reasoning for ${limits.hiddenReasoningSeconds} s with nothing said and no tool called, and was cut`;
        cutSilent = cutLoop = false;
        if (++cuts >= limits.sameFailure) {
          stop = `hidden reasoning cut ${cuts}x`;
          break;
        }
        prompt = `[harness] Your last turn ${why}. ${reasoningOff ? "Thinking is off: do not reason first. " : ""}Answer the last message directly, or call the tool it needs. ${await o.gaps()}`.trimEnd();
        o.log.push(`HARNESS: ${prompt}`);
        continue;
      }
      if (cappedTurn(o.session.messages)) {
        if (++capped >= limits.sameFailure) {
          stop = `token cap ${capped}x`;
          break;
        }
        prompt = `[harness] Your last turn ran to the token limit with no tool call, so it did nothing. Do not explain: call the tool the last message needs now. ${await o.gaps()}`.trimEnd();
        o.log.push(`HARNESS: ${prompt}`);
        continue;
      }
      capped = 0;
      if (forced) {
        prompt = `[harness] ${forced.prompt}`;
        narrowTo = forced.tools;
        forced = undefined;
        o.log.push(`HARNESS: ${prompt}`);
        continue;
      }
      const harnessAsk = async (question: string, why: string) => {
        handedOver.delete(question);
        o.log.push(`HARNESS: asked the journalist itself: ${question}`);
        const answer = await o.journalist.answer(question);
        o.log.push(`JOURNALIST: ${answer}`);
        if (o.dialogue.lastJournalist)
          (o.dialogue.history ??= []).unshift({ proposal: o.dialogue.lastProposal, answer: o.dialogue.lastJournalist });
        o.dialogue.lastProposal = question;
        o.dialogue.lastJournalist = answer;
        prompt = `[harness] ${why}; the harness asked it. Their answer: ${JSON.stringify(answer)}. Record it with the right tool, in their words.`;
        // A journalist who does not know which candidate leaves it to the desk: asked the menu again, a sheet with no
        // type answered "Nie wiem." until the storyboard stopped (sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-10).
        // The menu's first, the type the desk proposed, is offered as a yes/no question.
        const menuOf = question.match(/^Which one: (.+)\?$/)?.[1];
        if (menuOf && isUnsure(answer)) {
          const first = menuOf.split(/,\s*/)[0]!.trim();
          const offer = `Splash recommends ${first}. Would you like to go with ${first}?`;
          o.log.push(`HARNESS: asked the journalist itself: ${offer}`);
          const yes = await o.journalist.answer(offer);
          o.log.push(`JOURNALIST: ${yes}`);
          (o.dialogue.history ??= []).unshift({ proposal: question, answer });
          o.dialogue.lastProposal = offer;
          o.dialogue.lastJournalist = yes;
          prompt = isAffirmative(yes)
            ? `[harness] The journalist did not know which candidate, so the harness offered ${first}, the menu's first, and they agreed: ${JSON.stringify(yes)}. Call record_slot ${handedSlot} chosen "${first}" now.`
            : `[harness] The journalist did not know which candidate; offered ${first}, they answered ${JSON.stringify(yes)}. Record it with the right tool, in their words.`;
        }
        o.log.push(`HARNESS: ${prompt}`);
      };
      if (harnessAsks) {
        const question = harnessAsks;
        harnessAsks = "";
        await harnessAsk(question, `The tools asked you twice to put ${JSON.stringify(question)} to the journalist`);
        continue;
      }
      const said = o.session.getLastAssistantText() ?? "";
      o.log.push(`MODEL: ${said.slice(0, 1500)}`);
      if (await o.done()) {
        stop = "done";
        break;
      }
      if (!o.conversational) {
        stop ||= "ended";
        break;
      }
      // sealed3-ob-france-etats-unis (Qwen3.5-9B, 2026-11-27): record_credit refused with the question to ask, the turn
      // ended with nothing said, and the empty turn went to the journalist, who answered their last answer again. A
      // turn that called tools and then said nothing never reaches the journalist: a handed question is asked for it.
      if (!said.trim() && toolCalls > callsBefore && !offered && !menu) {
        if (turnHanded) {
          await harnessAsk(turnHanded, `A tool asked you to put ${JSON.stringify(turnHanded)} to the journalist and your turn ended with nothing said`);
          continue;
        }
        if (++cuts >= limits.sameFailure) {
          stop = `turn ended mute ${cuts}x`;
          break;
        }
        prompt = `[harness] Your last turn called tools and then ended with nothing said, so nothing went to the journalist. Read what the tools answered: call the tool it needs, or ask the journalist what is still open. ${await o.gaps()}`.trimEnd();
        o.log.push(`HARNESS: ${prompt}`);
        continue;
      }
      // Osaurus, stress-t web map (2026-11-11): a turn spent its whole talk budget in the thought channel and ended
      // with no word and no tool call; sent on, the empty turn drew "I don't know." from the journalist, twice.
      if (!said.trim() && toolCalls === callsBefore) {
        if (++cuts >= limits.sameFailure) {
          stop = `hidden reasoning cut ${cuts}x`;
          break;
        }
        prompt = `[harness] Your last turn ended with nothing said and no tool called. Thinking is off: do not reason first. Answer the last message directly, or call the tool it needs. ${await o.gaps()}`.trimEnd();
        o.log.push(`HARNESS: ${prompt}`);
        continue;
      }
      // A 12B discussed medium, format, treatment and producer over a dozen turns, said "I have everything
      // recorded", and never called record_slot; the claim nudge pointed it at the journalist's last words, a
      // repeated takeaway, and the storyboard ended on the round cap with no slot. Silence is counted, not claims.
      if (recorded === 0 && silent >= 3 && NO_SLOT.test(await o.gaps())) {
        const answers = [o.dialogue.lastJournalist, ...(o.dialogue.history ?? []).map((h) => h.answer)].filter(Boolean).slice(0, 8).reverse();
        prompt = `[harness] The slot is still not recorded: ${silent} turns went to the journalist with no tool called, so nothing would be produced. Call record_slot for slot "1" now, one call per field the journalist has answered (medium, format, size), then show_candidates, then record chosen and producer from their choice. Their answers so far, oldest first: ${JSON.stringify(answers)}.`;
        o.log.push(`HARNESS: ${prompt}`);
        silent = 0;
        narrow = true;
        continue;
      }
      // Osaurus run 28: a slot stood, nothing was chosen, and the 12B refused the journalist's treatment ten times on a
      // rule of its own, never asking the tool. The record tool, not the model's reading, says what is reachable.
      const open = recorded === 0 && silent >= 3 ? (await o.gaps()).match(NOTHING_CHOSEN) : null;
      if (open && o.dialogue.lastJournalist) {
        prompt = `[harness] ${silent} turns went to the journalist with nothing recorded, and slot ${open[1]} has nothing chosen. Their last answer was ${JSON.stringify(o.dialogue.lastJournalist)}. Call record_slot for slot "${open[1]}", field "chosen", value ${JSON.stringify(o.dialogue.lastJournalist)} now: the tool answers whether it is reachable in the slot's format, and shows the menu if none was shown. Do not refuse it yourself.`;
        o.log.push(`HARNESS: ${prompt}`);
        silent = 0;
        narrow = true;
        continue;
      }
      // stress-p on Qwen3.5-9B (2026-11-13): the journalist answered "English." eleven times and the model asked
      // again each time whether to use French, the newsroom's first language, until the record bound stopped it.
      const named = recorded === 0 && silent >= 3 && LANGUAGE_OPEN.test(await o.gaps()) ? languageCode(o.dialogue.lastJournalist ?? "") : undefined;
      if (named) {
        prompt = `[harness] ${silent} turns went to the journalist with nothing recorded, and their answer is ${JSON.stringify(o.dialogue.lastJournalist)}. Call record_language with code "${named}" now: the journalist chooses the delivery's language, and the newsroom's list does not overrule them. Then continue with what is still open.`;
        o.log.push(`HARNESS: ${prompt}`);
        silent = 0;
        // Not narrowed: the language takes one call, and the survey it opens reads references (stress-p, qc2:
        // three read_file calls refused as "not found" in the narrowed turn ended the session).
        continue;
      }
      // sealed-cm-world-fall, Qwen3.5-9B (2026-11-24): with only the survey open, the model asked the journalist
      // whether they wanted other subjects, took "No, thank you." as the survey's end, and never called record_subject.
      // sealed5-us-nevada-spike (Qwen3.5-9B, 2026-11-30): "I've recorded the survey" with no call gets it at once.
      if (recorded === 0 && (silent >= 3 || claimsRecord(said)) && surveyOnly(await o.gaps())) {
        prompt = `[harness] The survey of other subjects is yours to record, not a question for the journalist: ${silent} turns went to them with nothing recorded, and a "no" from them does not close it. Call record_subject now with ONE other angle this data supports that the takeaway does not use (id in hyphenated words, learns as the sentence a reader would learn, medium "chart" or "map", format "static"). The tool lists the data's columns if you need them.`;
        o.log.push(`HARNESS: ${prompt}`);
        silent = 0;
        narrow = true;
        continue;
      }
      // sealed5-cc-indonesia-rise (12B, 2026-11-30): told to show the menu the harness recorded, the model wrote "I have
      // recorded the Area Chart" instead; this nudge then had it record that type on the "Yes." that predated the menu.
      // A recorded menu nobody has seen goes to the journalist first.
      if (claimsRecord(said) && recorded === 0 && !menu) {
        // A gap that is a question for the journalist is not answered by recording their last message again
        // (sealed5-br-states-map, Qwen3.5-9B, 2026-11-30: the subject offer recorded six times, the format offer never asked).
        const gap = await o.gaps();
        prompt = /end your turn/.test(gap)
          ? `[harness] Nothing new was recorded in your last turn. ${gap}`
          : `[harness] Nothing was recorded in your last turn: no record tool succeeded. ${gap} Record the journalist's last answer with the right tool now (their last message was: ${JSON.stringify(o.dialogue.lastJournalist)}), then continue.`;
        o.log.push(`HARNESS: ${prompt}`);
        recorded = 0;
        continue;
      }
      // A turn that asks the journalist something goes to the journalist, whatever words it uses: "To
      // complete the slot, which ...?" was intercepted as a false "complete" until the round cap.
      if (CLAIMED_DONE.test(said) && !said.includes("?")) {
        prompt = `[harness] This step is not finished. ${await o.gaps()} Ask the journalist for what is missing, or record what they already said.`;
        o.log.push(`HARNESS: ${prompt}`);
        recorded = 0;
        continue;
      }
      // sealed-itu-least-connected, Qwen3.5-9B (2026-11-24): the journalist answered "Video."; the model said it
      // would proceed and sent that same message seven more times, never calling record_slot.
      if (recorded === 0 && said.trim() && said.trim() === lastSent) {
        const answers = [o.dialogue.lastJournalist, ...(o.dialogue.history ?? []).map((h) => h.answer)].filter(Boolean).slice(0, 8).reverse();
        prompt = `[harness] You wrote the journalist the same message as last turn, and nothing was recorded; it was not sent again. ${await o.gaps()} Their answers so far, oldest first: ${JSON.stringify(answers)}. Record what they answered with its record_ tool now, in their words.`;
        o.log.push(`HARNESS: ${prompt}`);
        narrow = true;
        continue;
      }
      // sealed2-fr-korea-lowest rerun l (12B, 2026-11-25): resumed with the subject recorded, it asked it again.
      const again = o.askedAgain?.(said);
      if (again) {
        prompt = `[harness] ${again}; the question was not sent to the journalist. ${await o.gaps()}`.trimEnd();
        o.log.push(`HARNESS: ${prompt}`);
        continue;
      }
      lastSent = said.trim();
      silent = recorded === 0 ? silent + 1 : 0;
      recorded = 0;
      const spoken = menuFromHarness ? "Which one?" : said.trim() || !offered ? said : `${offered}\n\nWhich one?`;
      menuFromHarness = false;
      const shown = menu ? `The candidates, as recorded:\n${menu}\n\n${spoken}` : spoken;
      menu = "";
      offered = "";
      const answer = await o.journalist.answer(shown);
      o.log.push(`JOURNALIST: ${answer}`);
      if (o.dialogue.lastJournalist)
        (o.dialogue.history ??= []).unshift({ proposal: o.dialogue.lastProposal, answer: o.dialogue.lastJournalist });
      o.dialogue.lastProposal = said;
      o.dialogue.lastJournalist = answer;
      if (o.gate?.asked) o.gate.answered = true;
      prompt = answer;
      // sealed2-fr-korea-lowest, 12B (2026-11-24): the journalist answered "Video." eight times and the model told them,
      // each time in other words, that video was not supported; record_slot took it at once when finally called. An
      // answer given twice with nothing recorded (not a yes, a no or an "I don't know") is the journalist's: the record tool, not prose, says if it cannot be.
      const before = o.dialogue.history?.[0]?.answer;
      const auto = await o.onAnswer?.(answer);
      if (auto) {
        o.log.push(`HARNESS: ${auto}`);
        // A question the record dictates word for word is asked by the harness: copying each one cost the 12B 35 s, seven
        // times a storyboard (sealed6-gr-summer-maxima, 2026-12-11).
        const asked: string[] = [];
        let last: string | undefined = auto;
        for (let k = 0; last && k < 8; k++) {
          const question = await o.nextQuestion?.();
          if (!question) break;
          const said = await o.journalist.answer(question);
          o.log.push(`HARNESS ASKS: ${question}`, `JOURNALIST: ${said}`);
          (o.dialogue.history ??= []).unshift({ proposal: o.dialogue.lastProposal, answer: o.dialogue.lastJournalist });
          o.dialogue.lastProposal = question;
          o.dialogue.lastJournalist = said;
          last = await o.onAnswer?.(said);
          asked.push(`- "${question}" — ${JSON.stringify(said)}${last ? "" : " (not recorded yet)"}`);
          if (last) o.log.push(`HARNESS: ${last}`);
        }
        prompt = asked.length
          ? `${answer}\n\n[harness] That answer is recorded. The harness then put the next questions to the journalist itself; do not ask them again:\n${asked.join("\n")}\n${last ?? `The last answer is not recorded: record it with its tool. ${await o.gaps()}`}`.trimEnd()
          : `${answer}\n\n[harness] ${auto}`;
        silent = 0;
        // The last record decided the menu and built it: the journalist sees it above the model's next words.
        if (last && MENU_BUILT.test(last)) {
          menu = last.split(MENU_BUILT)[1] ?? "";
          menuFromHarness = false;
        }
      } else if (silent >= 2 && before !== undefined && answer.trim() === before.trim() && !/^(?:yes\b|no\b|i don'?t know\b)/i.test(answer.trim()) && !isAffirmative(answer) && !isNegative(answer) && !isUnsure(answer)) {
        prompt = `[harness] The journalist answered ${JSON.stringify(answer)} twice and nothing was recorded. ${await o.gaps()} Record ${JSON.stringify(answer)} with its record_ tool now, in their words: do not tell them it is unavailable — the tool refuses with the reason if it cannot be recorded.`;
        o.log.push(`HARNESS: ${prompt}`);
        narrow = true;
      }
    }
  } catch (e) {
    stop = hung ? [stop, hung].filter(Boolean).join("; ") : stop || `error: ${(e as Error).message}`;
  } finally {
    clearTimeout(timer);
    hush();
    disarm();
    off();
  }
  return { rounds, toolCalls, stop: stop || "round cap", refusals, providerErrors };
}
