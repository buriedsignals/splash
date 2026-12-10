import { describe, expect, it } from "bun:test";
import { cappedTurn, claimsRecord, converse, isTokenLoop, unknownToolText } from "../src/conversation.ts";
import { gapsForModel } from "../src/tools/storyboard.ts";

/** A session that never calls a tool and asks the journalist something every turn, as the 12B did on China. */
function silentSession() {
  const prompts: string[] = [];
  const session = {
    subscribe: () => () => {},
    prompt: async (text: string) => void prompts.push(text),
    getLastAssistantText: () => `${"Would you like to proceed with the Chart medium?"} (turn ${prompts.length})`,
    abort: async () => {},
  };
  return { prompts, session };
}

const run = (gaps: string) => {
  const { prompts, session } = silentSession();
  const answers = ["Bar and column.", "A chart.", "Scrollytelling.", "Yes.", "Custom."];
  let n = 0;
  return converse({
    session: session as never,
    first: "Start the storyboard.",
    journalist: { answer: async () => answers[n++ % answers.length] },
    dialogue: { lastJournalist: "", lastProposal: "" },
    conversational: true,
    done: async () => false,
    gaps: async () => gaps,
    limits: { rounds: 6 },
    log: [],
  }).then(() => prompts);
};

describe("converse", () => {
  it("should ask for record_slot after three silent turns while no slot exists", async () => {
    const prompts = await run("no slot: nothing would be produced");
    expect(prompts[4]).toStartWith('[harness] The slot is still not recorded: 3 turns went to the journalist with no tool called, so nothing would be produced. Call record_slot for slot "1"');
  });

  it("should quote the journalist's answers oldest first in that nudge", async () => {
    const prompts = await run("no slot: nothing would be produced");
    expect(prompts[4]).toContain('["Bar and column.","A chart.","Scrollytelling."]');
  });

  // sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-10): the driver hands the conversation gapsForModel's text ("no
  // slot yet — …", "no treatment chosen — …"), which neither nudge read; the nudges fired only on the raw gap of the tests.
  it("should nudge on the gap text the driver actually sends", async () => {
    const prompts = await run(`Still open: ${gapsForModel(["no slot: nothing would be produced"]).join(" | ")}.`);
    expect(prompts[4]).toContain('["Bar and column.","A chart.","Scrollytelling."]');
  });

  it("should leave silent turns to the journalist once a slot exists", async () => {
    const prompts = await run("effectiveDate is missing");
    expect(prompts.some((p) => p.startsWith("[harness]"))).toBe(false);
  });
});

// Osaurus run 28 (2026-11-10): the storyboard listed treatments in prose without show_candidates; the journalist
// answered "Area (and stacked area)." ten times and the 12B refused it each time on a rule it invented, never
// calling record_slot, whose answer would have been the truth.
describe("converse when a slot exists and nothing is chosen", () => {
  const chosen = async (gaps = "slot 1: nothing chosen — gate 2 is not closed") => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => `${"I cannot record Area for a Static chart. Would you like a Line chart instead?"} (turn ${prompts.length})`,
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "Area (and stacked area)." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => gaps,
      limits: { rounds: 6 },
      log: [],
    });
    return prompts;
  };

  it("should ask for record_slot chosen with the journalist's own answer after three silent turns", async () => {
    expect((await chosen())[4]).toContain('record_slot for slot "1", field "chosen", value "Area (and stacked area)."');
  });

  it("should ask for record_slot chosen on the gap text the driver actually sends", async () => {
    expect((await chosen(`Still open: ${gapsForModel(["slot 1: nothing chosen"]).join(" | ")}.`))[4]).toContain('field "chosen", value "Area (and stacked area)."');
  });

  it("should tell the model the tool, not its own reading, decides what is reachable", async () => {
    expect((await chosen())[4]).toContain("the tool answers whether it is reachable");
  });
});

describe("converse narrowing a stalled turn", () => {
  const narrowed = async () => {
    const offered: string[][] = [];
    let active = ["read_file", "record_slot", "show_candidates"];
    const session = {
      subscribe: () => () => {},
      prompt: async () => void offered.push([...active]),
      getLastAssistantText: () => `Which medium would you like? (turn ${offered.length})`,
      abort: async () => {},
      getActiveToolNames: () => active,
      setActiveToolsByName: (names: string[]) => void (active = names),
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "A chart." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "no slot: nothing would be produced",
      limits: { rounds: 8 },
      log: [],
      recordTools: ["record_slot", "show_candidates"],
    });
    return offered;
  };

  it("should offer only the record tools on the turn after the stall nudge", async () => {
    expect((await narrowed())[4]).toEqual(["record_slot", "show_candidates"]);
  });

  it("should give every tool back on the turn after that", async () => {
    expect((await narrowed())[5]).toEqual(["read_file", "record_slot", "show_candidates"]);
  });

  it("should narrow the last round too", async () => {
    expect((await narrowed())[7]).toEqual(["record_slot", "show_candidates"]);
  });
});

describe("converse bounds (Spotlight's watchdog: 16 / 12 / 6)", () => {
  type Ev = { type: string; toolName?: string; isError?: boolean; result?: unknown; toolCallId?: string; args?: unknown };
  /** A session whose every prompt plays `turn` (the events of one model turn) through its listener. */
  const scripted = (turn: (i: number) => Ev[]) => {
    let listener: (e: Ev) => void = () => {};
    let i = 0;
    let aborted = false;
    return {
      session: {
        subscribe: (l: (e: Ev) => void) => ((listener = l), () => {}),
        prompt: async () => {
          for (const e of turn(i++)) {
            if (aborted) break;
            listener(e);
          }
        },
        getLastAssistantText: () => "Which medium would you like?",
        abort: async () => void (aborted = true),
      },
    };
  };
  const go = (turn: (i: number) => Ev[]) =>
    converse({
      session: scripted(turn).session as never,
      first: "Start.",
      journalist: { answer: async () => "A chart." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "effectiveDate is missing",
      limits: { rounds: 60, toolCalls: 500 },
      log: [],
    });
  const read = (i: number): Ev => ({ type: "tool_execution_end", toolName: "read_file", result: { content: [{ text: `r${i}` }] } });
  const refused = (i: number): Ev => ({ type: "tool_execution_end", toolName: "record_slot", isError: true, result: { content: [{ text: `refused ${i}` }] } });
  const record: Ev = { type: "tool_execution_end", toolName: "record_slot", result: { content: [{ text: "ok" }] } };

  // sealed2-wp-europe-map seeded run 15 (Qwen3.5-9B, 2026-11-26): the read gate refused and the model read on.
  describe("narrowing on a refusal", () => {
    const gated = async () => {
      let active = ["read_file", "list_dir", "write_file"];
      const offered: string[][] = [];
      const log: string[] = [];
      const base = scripted((i) => (i === 0 ? [refusedRead, refusedRead, refusedRead] : [{ type: "turn_end" }])).session;
      const session = {
        ...base,
        prompt: async () => (offered.push([...active]), base.prompt()),
        getActiveToolNames: () => active,
        setActiveToolsByName: (names: string[]) => void (active = names),
      };
      const r = await converse({
        session: session as never,
        first: "Start.",
        journalist: { answer: async () => "" },
        dialogue: { lastJournalist: "", lastProposal: "" },
        conversational: false,
        done: async () => false,
        gaps: async () => "",
        narrowOn: (_t, isError, text) => (isError && text.includes("no more reads") ? { tools: ["write_file"], prompt: "Write the beat." } : undefined),
        limits: { rounds: 3 },
        log,
      });
      return { offered, log, r, after: active };
    };
    const refusedRead: Ev = { type: "tool_execution_end", toolName: "read_file", isError: true, result: { content: [{ text: "no more reads before the beat exists" }] } };

    it("should offer only the named tools on the next turn", async () => {
      expect((await gated()).offered[1]).toEqual(["write_file"]);
    });

    it("should end the refused turn before its next read", async () => {
      expect((await gated()).r.refusals).toBe(1);
    });

    it("should tell the next turn why", async () => {
      expect((await gated()).log).toContain("HARNESS: [harness] Write the beat.");
    });

    it("should give the tools back after that turn", async () => {
      expect((await gated()).after).toEqual(["read_file", "list_dir", "write_file"]);
    });
  });

  // sealed2-fr-france-italie seeded run 4 (Qwen3.5-9B, 2026-11-26): the craft ran to its cap after a passing, looked-at render.
  it("should end the session when its settle rule says the work is done", async () => {
    const tool = (toolName: string): Ev => ({ type: "tool_execution_end", toolName, result: { content: [{ text: "ok" }] } });
    const seen: string[] = [];
    const r = await converse({
      session: scripted(() => [tool("render_beat"), tool("look"), tool("look"), tool("read_file"), { type: "turn_end" }]).session as never,
      first: "Start.",
      journalist: { answer: async () => "" },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      settle: (name) => (seen.push(name), seen.length >= 3 ? "settled" : undefined),
      log: [],
    });
    expect([r.stop, seen.length]).toEqual(["settled", 3]);
  });

  it("should stop a session that made no first record within 16 model turns", async () => {
    const r = await go((i) => [read(i), { type: "turn_end" }]);
    expect(r.stop).toBe("no first record in 16 model turns");
  });

  it("should stop a session that made no new record within 12 model turns of its last", async () => {
    const r = await go((i) => [i === 0 ? record : read(i), { type: "turn_end" }]);
    expect(r.stop).toBe("no new record in 12 model turns");
  });

  // G1a, 2026-11-07: a 12B recorded one gesture list forty times between renders; each accepted
  // repeat reset the bound, and the session ran to the eval's wall clock.
  it("should not count the same record again as a new one", async () => {
    const r = await go((i) => [
      { type: "tool_execution_start", toolCallId: `c${i}`, toolName: "record_gestures", args: { gestures: ["a"] } } as Ev,
      { type: "tool_execution_end", toolCallId: `c${i}`, toolName: "record_gestures", result: { content: [{ text: "ok" }] } } as Ev,
      { type: "turn_end" },
    ]);
    expect(r.stop).toBe("no new record in 12 model turns");
  });

  it("should count the same record as new once a file was written since", async () => {
    const r = await go((i) => [
      { type: "tool_execution_start", toolCallId: `w${i}`, toolName: "edit_file", args: {} } as Ev,
      { type: "tool_execution_end", toolCallId: `w${i}`, toolName: "edit_file", result: { content: [{ text: "ok" }] } } as Ev,
      { type: "tool_execution_start", toolCallId: `c${i}`, toolName: "record_gestures", args: { gestures: ["a"] } } as Ev,
      { type: "tool_execution_end", toolCallId: `c${i}`, toolName: "record_gestures", result: { content: [{ text: "ok" }] } } as Ev,
      { type: "turn_end" },
    ]);
    expect(r.stop).toBe("round cap");
  });

  // A craft session in web, video or scrolly has no record tool: its progress is the beat it writes. Counted only as
  // records, sixteen turns of writing and rendering would end it as "no first record".
  it("should count a written file as progress", async () => {
    const r = await go((i) => [
      { type: "tool_execution_start", toolCallId: `w${i}`, toolName: "edit_file", args: { old_text: `a${i}`, new_text: `b${i}` } } as Ev,
      { type: "tool_execution_end", toolCallId: `w${i}`, toolName: "edit_file", result: { content: [{ text: "ok" }] } } as Ev,
      { type: "turn_end" },
    ]);
    expect(r.stop).toBe("round cap");
  });

  it("should stop after six tool calls in a row refused, varied or not", async () => {
    const r = await go((i) => [refused(i), { type: "turn_end" }]);
    expect(r.stop).toBe("6 tool calls refused in a row");
  });

  // gx-bullet static, Qwen3.5-9B (2026-11-13): three reads of three different missing files under one long proof/
  // path shared their first 120 characters, counted as one failure three times, and ended the craft after 22 s.
  const missing = (i: number): Ev[] => [
    { type: "tool_execution_start", toolCallId: `m${i}`, toolName: "read_file", args: { path: `proof/f${i}` } },
    { type: "tool_execution_end", toolCallId: `m${i}`, toolName: "read_file", isError: true, result: { content: [{ text: `ENOENT: no such file or directory, open '${"/deep".repeat(30)}/f${i}'` }] } },
  ];
  it("should not count reads of three different missing files as the same failure", async () => {
    const r = await go((i) => [...(i < 3 ? missing(i) : [read(i)]), { type: "turn_end" }]);
    expect(r.stop).not.toBe("same failure 3x");
  });

  // sealed6-syria-refugees-flow rerun (Qwen3.5-9B, 2026-12-10): three renders refused for three different reasons
  // (fewer than 6 flows, check() threw, percent undefined) shared their first 300 characters, the render's path and a
  // log line printed before the refusal, and ended the craft as "same failure 3x" while each edit fixed the last one.
  const rendered = (i: number, why: string): Ev[] => [
    { type: "tool_execution_start", toolCallId: `r${i}`, toolName: "render_beat", args: { beat: "1", format: "scrolly" } },
    { type: "tool_execution_end", toolCallId: `r${i}`, toolName: "render_beat", isError: true, result: { content: [{ text: `$ ${"/deep".repeat(30)}/render-beat.mjs exit 1 stdout: limits: opened with the journalist's words — ${"Refugees ".repeat(20)}\nREFUSED — ${why}` }] } },
  ];
  it("should not count three renders refused for three different reasons as the same failure", async () => {
    const why = ["flows must be one per destination", "check() threw", "percent is not defined"];
    const r = await go((i) => [...(i < 3 ? rendered(i, why[i]) : [read(i)]), { type: "turn_end" }]);
    expect(r.stop).not.toBe("same failure 3x");
  });

  it("should keep the reason a one-shot session was stopped for, instead of calling it ended", async () => {
    const r = await converse({
      session: scripted(() => missing(0)).session as never,
      first: "Start.",
      journalist: { answer: async () => "" },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      limits: { sameFailure: 1 },
      log: [],
    });
    expect(r.stop).toBe("same failure 1x");
  });

  it("should count every refusal it saw, not only the streak that stopped it", async () => {
    const r = await go((i) => [refused(i), i % 3 === 2 ? record : read(i), { type: "turn_end" }]);
    expect(r.refusals).toBeGreaterThan(6);
  });
});

// Osaurus run 2026-11-08: with thinking off, the MLX 12B opened its thought channel and ran 16,384 hidden tokens
// (over ten minutes) in one storyboard turn; llama-server's --reasoning-budget 400 had cut that, Osaurus has no budget.
describe("converse cutting hidden reasoning", () => {
  const runaway = async () => {
    const prompts: string[] = [];
    let listener: (e: unknown) => void = () => {};
    let release: () => void = () => {};
    let turn = 0;
    const session = {
      subscribe: (f: (e: unknown) => void) => ((listener = f), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        if (turn++ > 0) return;
        listener({ type: "message_update", assistantMessageEvent: { type: "thinking_start" } });
        await new Promise<void>((r) => (release = r));
      },
      getLastAssistantText: () => "",
      abort: async () => release(),
    };
    const out = await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 3, hiddenReasoningSeconds: 0.05 },
      log: [],
    });
    return { prompts, out };
  };

  it("should cut a turn that stays in hidden reasoning and ask it again", async () => {
    const { prompts } = await runaway();
    expect(prompts[1]).toStartWith("[harness] Your last turn stayed in hidden reasoning");
  });

  it("should not end the session on that cut", async () => {
    const { out } = await runaway();
    expect(out.stop).toBe("ended");
  });
});

// Osaurus runs 18 and 20 (2026-11-09): a storyboard turn sent nothing for about thirteen minutes before its first
// thought token, so the hidden-reasoning cut, armed by that token, came too late, and the run ran out of its 45 minutes.
describe("converse cutting a turn that sends nothing", () => {
  const stalled = async () => {
    const prompts: string[] = [];
    let release: () => void = () => {};
    let turn = 0;
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => {
        prompts.push(text);
        if (turn++ > 0) return;
        await new Promise<void>((r) => (release = r));
      },
      getLastAssistantText: () => "",
      abort: async () => release(),
    };
    const out = await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 3, silentTurnSeconds: 0.05 },
      log: [],
    });
    return { prompts, out };
  };

  it("should cut a turn that sends nothing and ask it again", async () => {
    const { prompts } = await stalled();
    expect(prompts[1]).toStartWith("[harness] Your last turn sent nothing");
  });
});

// Osaurus, stress-t web map (2026-11-11): two storyboard turns spent the 2,048-token talk cap in the thought channel
// and ended with no word and no tool call; the empty turn went to the journalist, who answered "I don't know."
describe("converse with a turn that ends empty", () => {
  const empty = async () => {
    const prompts: string[] = [];
    const heard: string[] = [];
    let turn = 0;
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => {
        prompts.push(text);
        turn++;
      },
      getLastAssistantText: () => (turn === 1 ? "" : "Who is the subject?"),
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async (said: string) => (heard.push(said), "Germany.") },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 3 },
      log: [],
    });
    return { prompts, heard };
  };

  it("should ask the model again instead of sending the journalist an empty turn", async () => {
    const { heard } = await empty();
    expect(heard).not.toContain("");
  });

  it("should say why it asks again", async () => {
    const { prompts } = await empty();
    expect(prompts[1]).toStartWith("[harness] Your last turn ended with nothing said and no tool called");
  });
});

describe("converse when the language is open and the journalist named one", () => {
  const lang = async (answer: string) => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => `${"The newsroom only publishes in French (`fr`) and German (`de`). Should we proceed with French (`fr`)?"} (turn ${prompts.length})`,
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => answer },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "language is missing — nobody confirmed which language this story's own delivery is written in",
      limits: { rounds: 6 },
      log: [],
    });
    return prompts;
  };

  it("should ask for record_language with the code of the language the journalist named after three silent turns", async () => {
    expect((await lang("English."))[4]).toContain('record_language with code "en"');
  });

  it("should tell the model the journalist's answer outranks the newsroom's list", async () => {
    expect((await lang("English."))[4]).toContain("the newsroom's list does not overrule them");
  });

  it("should read a language the journalist names in its own tongue", async () => {
    expect((await lang("العربية."))[4]).toContain('record_language with code "ar"');
  });
});

describe("converse after the language nudge", () => {
  it("should keep every tool on the turn after it, so the survey that follows can read its references", async () => {
    const offered: string[][] = [];
    let active = ["read_file", "record_language", "record_slot"];
    const session = {
      subscribe: () => () => {},
      prompt: async () => void offered.push([...active]),
      getLastAssistantText: () => `${"Should we proceed with French (`fr`)?"} (turn ${offered.length})`,
      abort: async () => {},
      getActiveToolNames: () => active,
      setActiveToolsByName: (names: string[]) => void (active = names),
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "English." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "language is missing — nobody confirmed which language",
      limits: { rounds: 8 },
      log: [],
      recordTools: ["record_language", "record_slot"],
    });
    expect(offered[4]).toEqual(["read_file", "record_language", "record_slot"]);
  });
});

// gx-dot-strip static (the 12B, 2026-11-14): one craft turn streamed "<|channel>thought\n" over and over, 9 196
// characters in 454 s, and only the silence cut ended it. A short unit repeated that many times is no reasoning.
// sealed2-fr-europe-lowest, the 12B on Osaurus (2026-11-24): a craft turn hung, the silence cut and the 15-minute
// cap both sent their abort, and prompt() never returned; the run sat for over an hour on a server that no longer
// answered even a five-token request.
describe("converse when the provider ignores the abort", () => {
  it("should end the session a short grace after the abort instead of waiting on the turn forever", async () => {
    const session = {
      subscribe: () => () => {},
      prompt: () => new Promise<void>(() => {}),
      getLastAssistantText: () => "",
      abort: async () => {},
      messages: [],
    };
    const res = await converse({
      session: session as never,
      first: "Write the beat.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      limits: { silentTurnSeconds: 0.05, abortGraceSeconds: 0.05 },
      log: [],
    });
    expect(res.stop).toContain("did not end the turn");
  }, 5000);
});

describe("converse cutting a token loop", () => {
  const looping = async (unit: (k: number) => string) => {
    const prompts: string[] = [];
    let listener: (e: unknown) => void = () => {};
    let release: () => void = () => {};
    let turn = 0;
    const session = {
      subscribe: (f: (e: unknown) => void) => ((listener = f), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        if (turn++ > 0) return;
        listener({ type: "message_update", assistantMessageEvent: { type: "thinking_start" } });
        for (let k = 0; k < 200; k++)
          listener({ type: "message_update", assistantMessageEvent: { type: "thinking_delta", delta: unit(k) } });
        await Promise.race([new Promise<void>((r) => (release = r)), new Promise((r) => setTimeout(r, 300))]);
      },
      getLastAssistantText: () => "",
      abort: async () => release(),
    };
    await converse({
      session: session as never,
      first: "Write the beat.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 3 },
      log: [],
    });
    return prompts;
  };

  it("should cut a turn that repeats one short unit and ask it again", async () => {
    expect((await looping(() => "<|channel>thought\n"))[1]).toStartWith("[harness] Your last turn repeated");
  });

  it("should let varied reasoning run", async () => {
    const prompts = await looping((k) => `step ${k}: Poland rose ${(k * 0.37).toFixed(2)} points; `);
    expect(prompts.length).toBe(1);
  });
});

describe("isTokenLoop", () => {
  it("should not take a markdown rule for a loop", () => {
    expect(isTokenLoop(`Le plancher est monté.\n${"-".repeat(40)}`)).toBe(false);
  });

  it("should take the 12B's thought-channel repeat for a loop", () => {
    expect(isTokenLoop("<|channel>thought\n".repeat(30))).toBe(true);
  });
});

// gx-area scrolly delivery (Qwen3.5-9B, 2026-11-15): offer_forms listed four forms, the turn then ended with no word;
// the journalist was sent "" and answered "I don't know.", and delivery stopped at "no first record in 16 model turns".
describe("converse with offered forms and nothing said", () => {
  const offered = async () => {
    const heard: string[] = [];
    let listener: (e: unknown) => void = () => {};
    const session = {
      subscribe: (l: (e: unknown) => void) => ((listener = l), () => {}),
      prompt: async () =>
        listener({ type: "tool_execution_end", toolName: "offer_forms", result: { content: [{ text: "- owned-file — The file itself\n- source-bundle — Runnable source" }] } }),
      getLastAssistantText: () => "",
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Deliver.",
      journalist: { answer: async (said: string) => (heard.push(said), "owned-file") },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 2 },
      log: [],
    });
    return heard;
  };

  it("should show the journalist the forms the tool listed", async () => {
    expect((await offered())[0]).toContain("- owned-file — The file itself");
  });
});

describe("converse on a provider failure", () => {
  const failing = () => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => "",
      abort: async () => {},
      messages: [{ role: "assistant", stopReason: "error", errorMessage: "context length exceeded" }],
    };
    return { prompts, session };
  };
  const go = () => {
    const { prompts, session } = failing();
    return converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 6 },
      log: [],
    }).then((r) => ({ r, prompts }));
  };

  it("should stop with the provider's own message", async () => {
    expect((await go()).r.stop).toBe("provider error 3x: context length exceeded");
  });

  it("should count every failed turn", async () => {
    expect((await go()).r.providerErrors).toBe(3);
  });

  it("should resend the same prompt rather than a hidden-reasoning nudge", async () => {
    expect((await go()).prompts).toEqual(["Start the storyboard.", "Start the storyboard.", "Start the storyboard."]);
  });
});

// sealed-cm-world-fall, 12B (2026-11-23): record_hand was refused twelve times with "they wrote no date: ask them",
// each call with another invented date, so no two refusals were the same failure; the 12B never asked, and the
// storyboard ended on the turn cap. A refusal that hands over its question is put to the journalist by the harness
// once the model has been told it twice.
describe("converse when a refusal hands over a question the model does not ask", () => {
  type Ev = { type: string; toolName?: string; isError?: boolean; result?: unknown };
  const QUESTION = "What date is the data as of?";
  const loop = async () => {
    let listener: (e: Ev) => void = () => {};
    let aborted = false;
    let n = 0;
    const prompts: string[] = [];
    const asked: string[] = [];
    const session = {
      subscribe: (l: (e: Ev) => void) => ((listener = l), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        aborted = false;
        for (let k = 0; k < 4 && !aborted; k++)
          listener({
            type: "tool_execution_end",
            toolName: "record_hand",
            isError: true,
            result: { content: [{ text: `effectiveDate must be a date the journalist wrote, and they wrote no date (2024-05-2${n++}): ask the journalist "${QUESTION}", and end your turn` }] },
          });
      },
      getLastAssistantText: () => "I recorded the date.",
      abort: async () => void (aborted = true),
    };
    await converse({
      session: session as never,
      first: "Start.",
      journalist: { answer: async (q: string) => (asked.push(q), "The data runs to 2024.") },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "effectiveDate is missing",
      limits: { rounds: 2, toolCalls: 500 },
      log: [],
    });
    return { prompts, asked };
  };

  it("should put the refusal's own question to the journalist", async () => {
    expect((await loop()).asked[0]).toBe(QUESTION);
  });

  it("should hand the model the journalist's answer to that question", async () => {
    expect((await loop()).prompts[1]).toContain(`"${QUESTION}"`);
  });
});

// sealed-itu-least-connected, Qwen3.5-9B (2026-11-24): the journalist answered "Video."; the model said it would
// proceed with Video and sent that same message seven more times, never calling record_slot.
describe("converse when the model sends the journalist the same message again", () => {
  const SAME = "I recommend Static. However, since you've chosen Video, I'll proceed with that format. Shall we?";
  const repeat = async () => {
    const prompts: string[] = [];
    const sent: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => SAME,
      abort: async () => {},
      getActiveToolNames: () => ["read_file", "record_slot"],
      setActiveToolsByName: () => {},
    };
    const answers = ["Video.", "A chart.", "A chart."];
    await converse({
      session: session as never,
      first: "Start.",
      journalist: { answer: async (q: string) => (sent.push(q), answers[sent.length - 1] ?? "A chart.") },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => 'slot 1: format is missing — ask the journalist "Static, interactive web, video or scrollytelling?"',
      limits: { rounds: 3 },
      log: [],
      recordTools: ["record_slot"],
    });
    return { prompts, sent };
  };

  it("should not send the journalist the same message a second time", async () => {
    expect((await repeat()).sent).toEqual([SAME]);
  });

  it("should hand the model the journalist's answers instead", async () => {
    expect((await repeat()).prompts[2]).toContain('["Video."]');
  });
});

// sealed-cm-world-fall, Qwen3.5-9B (2026-11-24): with only the survey open, the model asked the journalist whether
// they wanted other subjects, took "No, thank you." as the survey's end, and never called record_subject.
describe("converse when only the survey of other subjects is open", () => {
  const surveyed = async (gap: string) => {
    const prompts: string[] = [];
    const active: string[][] = [];
    let tools = ["read_file", "record_subject", "record_slot"];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void (prompts.push(text), active.push([...tools])),
      getLastAssistantText: () => `Would you like to add other subjects? (turn ${prompts.length})`,
      abort: async () => {},
      getActiveToolNames: () => tools,
      setActiveToolsByName: (names: string[]) => void (tools = names),
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "No, thank you." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => gap,
      limits: { rounds: 8 },
      log: [],
      recordTools: ["record_subject", "record_slot"],
    });
    return { prompts, active };
  };
  const GAP = "Still open (1): the survey of other subjects is open — propose ONE other angle this data supports to the journalist, then record it with record_subject";

  it("should tell the model the survey is its own record after three silent turns", async () => {
    expect((await surveyed(GAP)).prompts[4]).toStartWith("[harness] The survey of other subjects is yours to record");
  });

  it("should narrow that turn to the record tools", async () => {
    expect((await surveyed(GAP)).active[4]).toEqual(["record_subject", "record_slot"]);
  });

  it("should read the driver's own wording of that gap", async () => {
    const driver = "Still open: the survey of other subjects (record_subject) is not recorded.";
    expect((await surveyed(driver)).prompts[4]).toStartWith("[harness] The survey of other subjects is yours to record");
  });

  it("should leave the journalist's turn alone while the slot is still open", async () => {
    expect((await surveyed(`slot 1: format is missing | ${GAP}`)).prompts[4]).toBe("No, thank you.");
  });
});

// Repair replay, area chart, 26B on Osaurus (2026-11-24): after a refusal that gave the value to write, the teacher
// wrote prose for 1,666 s until the token cap, with no tool call, and the turn was read as its answer. A turn cut by
// the token cap with no call is told so and asked for the call; three in a row stop the session on it.
describe("converse on a turn cut by the token cap", () => {
  const capped = () => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => "The render was REFUSED! This is great! Wait, this means the kit computed",
      abort: async () => {},
      messages: [{ role: "assistant", stopReason: "length", content: [{ type: "text", text: "The render was REFUSED!" }] }],
    };
    return { prompts, session };
  };
  const go = () => {
    const { prompts, session } = capped();
    return converse({
      session: session as never,
      first: "Fix the beat.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 6 },
      log: [],
    }).then((r) => ({ r, prompts }));
  };

  it("should stop on the third capped turn", async () => {
    expect((await go()).r.stop).toBe("token cap 3x");
  });

  it("should ask for the tool call after a capped turn", async () => {
    expect((await go()).prompts[1]).toContain("token limit");
  });
});

describe("cappedTurn", () => {
  it("should not count a capped turn that called a tool", () => {
    expect(cappedTurn([{ role: "assistant", stopReason: "length", content: [{ type: "toolCall", name: "edit_file" }] }])).toBe(false);
  });
  it("should count a capped turn of prose", () => {
    expect(cappedTurn([{ role: "assistant", stopReason: "length", content: [{ type: "text", text: "x" }] }])).toBe(true);
  });
  it("should not count a turn that stopped on its own", () => {
    expect(cappedTurn([{ role: "assistant", stopReason: "stop", content: [{ type: "text", text: "x" }] }])).toBe(false);
  });
});

// Pi answers an invented tool with "Tool X not found" only; Qwen3.5-9B (2026-11-13/20/23) and the 12B (sealed2-fr-europe-lowest,
// 2026-11-24) called propose_formats, a function name read off SKILL.md, and were told nothing about what exists.
describe("converse on a call to a tool that does not exist", () => {
  it("should tell the model which tools exist", async () => {
    const event = { type: "tool_execution_end", toolName: "propose_formats", isError: true, result: { content: [{ text: "Tool propose_formats not found" }] } };
    let listener: (e: unknown) => void = () => {};
    let n = 0;
    await converse({
      session: {
        subscribe: (l: (e: unknown) => void) => ((listener = l), () => {}),
        prompt: async () => void (n++ === 0 && listener(event)),
        getLastAssistantText: () => "Done.",
        abort: async () => {},
        agent: { state: { tools: [{ name: "record_slot" }, { name: "show_candidates" }] } },
      } as never,
      first: "Start.",
      journalist: { answer: async () => "Yes." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: false,
      done: async () => true,
      gaps: async () => "",
      limits: { rounds: 2, toolCalls: 50 },
      log: [],
    });
    expect(event.result.content[0].text).toContain("Your tools are: record_slot, show_candidates");
  });
});

describe("unknownToolText", () => {
  it("should send a menu tool back to the journalist's question", () => {
    expect(unknownToolText("propose_formats", ["record_slot"])).toContain("A menu is not a tool");
  });
});

// sealed2-fr-korea-lowest, 12B (2026-11-24): the journalist answered "Video." eight times; the model told them each
// time, in slightly different words, that video was not supported, and never called record_slot, which takes it.
describe("converse when the journalist gives the same answer twice and nothing is recorded", () => {
  const twice = async (answer: string) => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => `I'm sorry, video is not supported for this chart (${prompts.length}). Which format?`,
      abort: async () => {},
      getActiveToolNames: () => ["read_file", "record_slot"],
      setActiveToolsByName: () => {},
    };
    await converse({
      session: session as never,
      first: "Start.",
      journalist: { answer: async () => answer },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => 'slot 1: format is missing — ask the journalist "Static, interactive web, video or scrollytelling?"',
      limits: { rounds: 3 },
      log: [],
      recordTools: ["record_slot"],
    });
    return prompts;
  };

  it("should tell the model to record the repeated answer with its tool", async () => {
    expect((await twice("Video."))[2]).toContain('"Video." twice');
  });

  it("should not treat a repeated I don't know as an answer to record", async () => {
    expect((await twice("I don't know."))[2]).toBe("I don't know.");
  });
});

// sealed2-fr-korea-lowest run i (12B, Osaurus, 2026-11-25): a craft turn called read_file, and the model request that
// followed the tool result sent nothing for 774 s. The silence cut was armed once per prompt and cleared at the first
// message's end, so every later request of the same agent loop ran unguarded.
describe("converse cutting a request that sends nothing after a tool call", () => {
  const stalledAfterTool = async () => {
    const prompts: string[] = [];
    const log: string[] = [];
    let listener: (e: unknown) => void = () => {};
    let release: () => void = () => {};
    let turn = 0;
    const session = {
      subscribe: (f: (e: unknown) => void) => ((listener = f), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        if (turn++ > 0) return;
        listener({ type: "turn_start" });
        listener({ type: "message_update", assistantMessageEvent: { type: "toolcall_start" } });
        listener({ type: "message_end" });
        listener({ type: "turn_end", toolResults: [] });
        listener({ type: "turn_start" });
        await new Promise<void>((r) => (release = r));
      },
      getLastAssistantText: () => "",
      abort: async () => release(),
    };
    const out = await Promise.race([
      converse({
        session: session as never,
        first: "Write the beat.",
        journalist: { answer: async () => "Yes." },
        dialogue: { lastJournalist: "", lastProposal: "" },
        conversational: false,
        done: async () => false,
        gaps: async () => "",
        limits: { rounds: 3, silentTurnSeconds: 0.05 },
        log,
      }),
      new Promise((r) => setTimeout(() => r("hung"), 1000)),
    ]);
    return { prompts, log, out };
  };

  it("should cut the silent request that follows a tool call", async () => {
    const { log } = await stalledAfterTool();
    expect(log.some((l) => l.includes("silence cut"))).toBe(true);
  });
});

// Same run: toolcall_start and text_start cleared the silence cut for the rest of the request, so a stream that stalls
// mid tool call was guarded by nothing but the 45-minute cap. Silence is now no streamed token for silentTurnSeconds.
describe("converse cutting a stream that stalls after it started", () => {
  const stalledMidCall = async (events: { type: string; delta?: string }[]) => {
    const log: string[] = [];
    let listener: (e: unknown) => void = () => {};
    let release: () => void = () => {};
    let turn = 0;
    const session = {
      subscribe: (f: (e: unknown) => void) => ((listener = f), () => {}),
      prompt: async () => {
        if (turn++ > 0) return;
        listener({ type: "turn_start" });
        for (const ev of events) listener({ type: "message_update", assistantMessageEvent: ev });
        await new Promise<void>((r) => (release = r));
      },
      getLastAssistantText: () => "",
      abort: async () => release(),
    };
    await Promise.race([
      converse({
        session: session as never,
        first: "Write the beat.",
        journalist: { answer: async () => "Yes." },
        dialogue: { lastJournalist: "", lastProposal: "" },
        conversational: false,
        done: async () => false,
        gaps: async () => "",
        limits: { rounds: 3, silentTurnSeconds: 0.05 },
        log,
      }),
      new Promise((r) => setTimeout(() => r("hung"), 1000)),
    ]);
    return log;
  };

  it("should cut a tool call whose stream stops", async () => {
    const log = await stalledMidCall([{ type: "toolcall_start" }, { type: "toolcall_delta", delta: '{"path":' }]);
    expect(log.some((l) => l.includes("silence cut"))).toBe(true);
  });
  it("should cut a text whose stream stops", async () => {
    const log = await stalledMidCall([{ type: "text_start" }, { type: "text_delta", delta: "The beat" }]);
    expect(log.some((l) => l.includes("silence cut"))).toBe(true);
  });
});

// sealed2-fr-korea-lowest rerun l (12B, Osaurus, 2026-11-25): resumed with the subject recorded, the 12B asked the
// journalist "who is the subject" again; the harness now answers a question about a recorded field itself.
describe("converse when the model asks a recorded field again", () => {
  const reask = async () => {
    const prompts: string[] = [];
    const asked: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => (prompts.length === 1 ? "In this data, who is the subject of your piece?" : `What does this data NOT let you conclude? (${prompts.length})`),
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Resume the storyboard.",
      journalist: { answer: async (q: string) => (asked.push(q), "Macao.") },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "limits is missing",
      askedAgain: (said: string) => (said.includes("subject") ? 'subject is already recorded: "Macao"' : undefined),
      limits: { rounds: 2 },
      log: [],
    });
    return { prompts, asked };
  };
  it("should not send the journalist a question about a recorded field", async () => {
    expect((await reask()).asked.some((q) => q.includes("subject"))).toBe(false);
  });
  it("should tell the model the field is recorded and what is still open", async () => {
    expect((await reask()).prompts[1]).toBe('[harness] subject is already recorded: "Macao"; the question was not sent to the journalist. limits is missing');
  });
  it("should still send a question about an open field", async () => {
    expect((await reask()).asked).toEqual(["What does this data NOT let you conclude? (2)"]);
  });
});

// sealed2-fr-france-italie (12B, 2026-11-25): "I will record that this data does not represent…" recorded nothing, the
// limits stayed open for fourteen minutes, and the storyboard reached its cap.
describe("a turn that says it records", () => {
  it("should count a promise to record as a claim", () => {
    expect(claimsRecord("That is an important distinction. I will record that this data is a period rate. Where should it go?")).toBe(true);
  });

  it("should count a past record as a claim", () => {
    expect(claimsRecord("I have recorded the format.")).toBe(true);
  });

  it("should not count a question asking leave to record", () => {
    expect(claimsRecord("Shall I record medium: chart?")).toBe(false);
  });
});

// sealed3-ob-france-etats-unis (Qwen3.5-9B, 2026-11-27): record_hand credit refused with the question to ask, the turn
// ended with nothing said, and the empty turn went to the journalist, who repeated "Français.".
describe("converse with a mute turn after tool calls", () => {
  type Ev = { type: string; toolName?: string; isError?: boolean; result?: unknown };
  const QUESTION = "Who does this data come from, how do you credit them, and as of what date?";
  const mute = async (refusal: string) => {
    const heard: string[] = [];
    const prompts: string[] = [];
    let listener: (e: Ev) => void = () => {};
    let turn = 0;
    const session = {
      subscribe: (l: (e: Ev) => void) => ((listener = l), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        if (turn++ === 0) listener({ type: "tool_execution_end", toolName: "record_hand", isError: true, result: { content: [{ text: refusal }] } });
      },
      getLastAssistantText: () => (turn === 1 ? "" : "Which palette?"),
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Continue.",
      journalist: { answer: async (said: string) => (heard.push(said), "Our World in Data, 2025.") },
      dialogue: { lastJournalist: "Français.", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 3 },
      log: [],
    });
    return { heard, prompts };
  };
  const handing = `credit must be the journalist's own words. Their last message was "Français.": if it does not, ask the journalist "${QUESTION}" and end your turn`;

  it("should ask the journalist the question the refusal handed over", async () => {
    expect((await mute(handing)).heard[0]).toBe(QUESTION);
  });

  it("should give the model the journalist's answer to record", async () => {
    expect((await mute(handing)).prompts[1]).toContain('"Our World in Data, 2025."');
  });

  it("should not send the journalist an empty turn when the refusal handed no question", async () => {
    expect((await mute("credit is not a known field")).heard).not.toContain("");
  });

  it("should tell the model its tool turn ended mute", async () => {
    expect((await mute("credit is not a known field")).prompts[1]).toStartWith("[harness] Your last turn called tools and then ended with nothing said");
  });
});

// sealed5-us-nevada-spike (Qwen3.5-9B, Osaurus, 2026-11-30): with only the survey open, the model wrote "I've recorded
// the survey of other subjects" and named one, with no record_subject call, then asked the journalist; the storyboard
// hit its 20-minute cap there. A claimed record with nothing recorded gets the survey's own nudge at once.
describe("converse when the model claims the survey is recorded and nothing is", () => {
  it("should send the survey nudge on the first such turn", async () => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => "I've recorded the survey of other subjects. Subject: state-unemployment-comparison.",
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "No, thank you." },
      dialogue: { lastJournalist: "Landscape.", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "Still open (1): the survey of other subjects is open — it is yours to record, not a question for the journalist",
      limits: { rounds: 3 },
      log: [],
    });
    expect(prompts[1]).toStartWith("[harness] The survey of other subjects is yours to record");
  });
});

// sealed5-cc-indonesia-rise (12B, 2026-11-30): record_slot refused a chosen type with no menu shown and recorded one
// itself; the model wrote "I have recorded the Area Chart" instead of showing it, and the nothing-recorded nudge then
// had it record Area on the "Yes." the journalist gave before any menu existed.
describe("converse with a menu the harness recorded", () => {
  const MENU = "- **Area (and stacked area)** (video) — a line with the space beneath it filled\n- **Line** (video) — a trend";
  const run = async () => {
    const asked: string[] = [];
    const prompts: string[] = [];
    let listener: (e: object) => void = () => {};
    let i = 0;
    const session = {
      subscribe: (l: (e: object) => void) => ((listener = l), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        if (i++ === 0)
          listener({
            type: "tool_execution_end",
            toolName: "record_slot",
            isError: true,
            result: { content: [{ text: `no menu had been shown, so nothing is chosen yet. The harness recorded this menu; show it to the journalist, ask which one, and end your turn:\n${MENU}` }] },
          });
      },
      getLastAssistantText: () => "I have recorded the Area Chart as the treatment for Slot 1. Next, what size should this video be?",
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start.",
      journalist: { answer: async (q: string) => (asked.push(q), "Line.") },
      dialogue: { lastJournalist: "Yes.", lastProposal: "Would you like to go with the Area Chart?" },
      conversational: true,
      done: async () => asked.length > 0,
      gaps: async () => "slot 1: no treatment chosen — call show_candidates, show its menu as it returns, then record_slot 1 chosen with the journalist's pick",
      limits: { rounds: 4 },
      log: [],
    });
    return { asked, prompts };
  };

  it("should send the recorded menu to the journalist, not a nudge to record their earlier answer", async () => {
    const { prompts } = await run();
    expect(prompts.some((p) => p.includes("Record the journalist's last answer"))).toBe(false);
  });

  it("should ask the journalist which one of the recorded menu, without the model's false claim", async () => {
    const { asked } = await run();
    expect(asked[0]).toBe(`The candidates, as recorded:\n${MENU}\n\nWhich one?`);
  });
});

// sealed6-gr-summer-maxima run 6 (12B, 2026-12-03): "Δεν ξέρω." (I don't know) given twice was taken for an answer to
// record, and the model was told to record it as the chart type: the exemption read "I don't know" in English only.
describe("converse when the journalist says they don't know, twice, in Greek", () => {
  const unsure = async (answer: string) => {
    const prompts: string[] = [];
    let turn = 0;
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void (prompts.push(text), turn++),
      getLastAssistantText: () => `Ποιο προτιμάτε: **Box plot** ή **Dot strip**; (${turn})`,
      abort: async () => {},
      getActiveToolNames: () => ["read_file", "record_slot"],
      setActiveToolsByName: () => {},
    };
    await converse({
      session: session as never,
      first: "Start.",
      journalist: { answer: async () => answer },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "slot 1: no treatment chosen",
      limits: { rounds: 5 },
      log: [],
      recordTools: ["record_slot"],
    });
    return prompts;
  };

  it("should not tell the model to record it", async () => {
    expect((await unsure("Δεν ξέρω.")).filter((p) => p.includes("twice and nothing was recorded"))).toEqual([]);
  });
  it("should still tell the model to record a real answer given twice", async () => {
    expect((await unsure("Box plot.")).some((p) => p.includes("twice and nothing was recorded"))).toBe(true);
  });
});

// sealed6-pl-exports-partners (qwen3.5-9b, run 10): the sheet leaves the type to the desk, so "Which one: Pie and
// donut, Treemap?", asked by the harness, was answered "Nie wiem." every time; the harness asked it again and the
// storyboard stopped. A journalist who does not know is offered the menu's first as a yes/no question.
describe("converse when the journalist does not know which candidate", () => {
  type Ev = { type: string; toolName?: string; isError?: boolean; result?: unknown };
  const run = async () => {
    const heard: string[] = [];
    const prompts: string[] = [];
    let listener: (e: Ev) => void = () => {};
    let turn = 0;
    const session = {
      subscribe: (l: (e: Ev) => void) => ((listener = l), () => {}),
      prompt: async (text: string) => {
        prompts.push(text);
        if (turn++ === 0)
          listener({ type: "tool_execution_end", toolName: "record_slot", isError: true, result: { content: [{ text: 'slot 1\'s chosen was refused 3 times — it is the journalist\'s to answer: ask the journalist "Which one: Pie and donut, Treemap?", end your turn' }] } });
      },
      getLastAssistantText: () => (turn === 1 ? "" : "Next?"),
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Continue.",
      journalist: { answer: async (said: string) => (heard.push(said), /^Which one/.test(said) ? "Nie wiem." : "Tak.") },
      dialogue: { lastJournalist: "Tak.", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 3 },
      log: [],
    });
    return { heard, prompts };
  };

  it("should offer the menu's first as a yes/no question", async () => {
    expect((await run()).heard[1]).toMatch(/Pie and donut.*\?$/);
  });

  it("should tell the model to record the type the journalist agreed to", async () => {
    expect((await run()).prompts[1]).toContain('record_slot 1 chosen "Pie and donut"');
  });
});
