// One rule per storyboard slot (plan U11, KTD6): the second refusal of the same field on one slot hands its question
// to the journalist. The conversation's loop detection keys on identical call and output, so a student recording
// "static", then "web", then "video" after "A chart." was never caught (sealed5-br-northeast-top rerun, 12B, 2026-11-30);
// the per-trigger patches 50affc536, fbe842740 and a34ed0f72 each closed one wording of that loop.
import { beforeEach, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { converse } from "../src/conversation.ts";
import type { Bases } from "../src/tools/fs.ts";
import {
  type Dialogue,
  SLOT_RULE_MARK,
  storyboardTools,
} from "../src/tools/storyboard.ts";

const SOURCE = join(
  resolve(import.meta.dirname, "../.."),
  "stories/stress-p-transport-ridership/source",
);
const HANDED = /ask the journalist "([^"]+)"/;
const call = (tool: { execute: Function }, params: object) =>
  tool.execute("t1", params, undefined, undefined, undefined);
const refusal = async (p: Promise<unknown>) =>
  p.then(
    () => "",
    (e: Error) => String(e.message),
  );

/** Both slots drawn as charts, on the journalist's "A chart.", before any format is recorded. */
const withMedium = async (tools: ReturnType<typeof storyboardTools>) => {
  for (const slot of ["1", "2"]) await call(tools.recordSlot, { slot, field: "medium", value: "chart" });
};

let bases: Bases;
let dialogue: Dialogue;
beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), "splash-slot-loop-"));
  const storyDir = join(root, "stories", "demo");
  mkdirSync(storyDir, { recursive: true });
  cpSync(SOURCE, join(storyDir, "source"), { recursive: true });
  bases = { root, storyDir };
  dialogue = { lastJournalist: "A chart.", lastProposal: "" };
});

describe("the storyboard's per-slot rule", () => {
  it("should hand slot 2's format question to the journalist on the second refusal, whatever its wording", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1", "2"] });
    await withMedium(tools);
    await refusal(
      call(tools.recordSlot, { slot: "2", field: "format", value: "static" }),
    );
    dialogue.lastJournalist = "Make it a chart please.";
    const second = await refusal(
      call(tools.recordSlot, { slot: "2", field: "format", value: "web" }),
    );
    expect([
      second.includes(SLOT_RULE_MARK),
      second.match(HANDED)?.[1],
    ]).toEqual([true, "Static, interactive web, video or scrollytelling?"]);
  });

  // p1-repro-vietnam-clean-cooking (12B, 2026-12-01): "show departure from an expected ordering", read off the skill's
  // own reference, was recorded as slot 1's intent after "English."; refused twice, it cost six minutes of the cap.
  it("should hand the intent question over on the first refusal of an intent no journalist word supports", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1"] });
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    dialogue.lastJournalist = "English.";
    dialogue.history = [{ proposal: "Who is the subject?", answer: "Vietnam." }];
    const first = await refusal(
      call(tools.recordSlot, { slot: "1", field: "intent", value: "show departure from an expected ordering" }),
    );
    expect([first.includes(SLOT_RULE_MARK), first.match(HANDED)?.[1]?.startsWith("Comparison between categories")]).toEqual([
      true,
      true,
    ]);
  });

  it("should keep the second-refusal threshold for an intent that rewords the journalist's answer", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1"] });
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    dialogue.lastJournalist = "Change over time.";
    const first = await refusal(
      call(tools.recordSlot, { slot: "1", field: "intent", value: "change over time of the share" }),
    );
    expect([first !== "", first.includes(SLOT_RULE_MARK)]).toEqual([true, false]);
  });

  // sealed6-pl-mix-change run 3 (12B, 2026-12-02): the journalist had just answered the intent question in Polish, the
  // student translated it, and the rule asked the journalist the same question again; the step stopped with no record.
  it("should send the student back to the journalist's own words when they have just answered the intent question", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1"] });
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    dialogue.lastProposal =
      "Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?";
    dialogue.lastJournalist = "Sekwencja zmian: jak z jednej sumy dochodzi się do drugiej.";
    const first = await refusal(call(tools.recordSlot, { slot: "1", field: "intent", value: "sequence-of-changes" }));
    expect([first.includes(SLOT_RULE_MARK), first.includes("Sekwencja zmian: jak z jednej sumy dochodzi się do drugiej.")]).toEqual([
      false,
      true,
    ]);
  });

  it("should not hand anything over for refusals on two different slots", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1", "2"] });
    await withMedium(tools);
    await refusal(
      call(tools.recordSlot, { slot: "1", field: "format", value: "static" }),
    );
    const second = await refusal(
      call(tools.recordSlot, { slot: "2", field: "format", value: "web" }),
    );
    expect(second.includes(SLOT_RULE_MARK)).toBe(false);
  });

  it("should count afresh once the field records", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1", "2"] });
    await withMedium(tools);
    await refusal(call(tools.recordSlot, { slot: "2", field: "format", value: "static" }));
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, { slot: "2", field: "format", value: "static" });
    dialogue.lastJournalist = "Hmm.";
    const after = await refusal(call(tools.recordSlot, { slot: "2", field: "format", value: "web" }));
    expect(after.includes(SLOT_RULE_MARK)).toBe(false);
  });

  // sealed6-pl-mix-change (12B, 2026-12-02): the intent was recorded, the student repeated it twice, and the rule asked
  // the journalist the intent question again while the open gap was the treatment pick, until the step stopped.
  it("should not hand over a field's question when the refusals only repeat its recorded value", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1", "2"] });
    await withMedium(tools);
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, { slot: "2", field: "format", value: "static" });
    dialogue.lastJournalist = "Hmm.";
    await refusal(call(tools.recordSlot, { slot: "2", field: "format", value: "static" }));
    const second = await refusal(call(tools.recordSlot, { slot: "2", field: "format", value: "static" }));
    expect([second !== "", second.includes(SLOT_RULE_MARK)]).toEqual([true, false]);
  });

  it("should record the journalist's answer on that slot after the hand-over", async () => {
    const tools = storyboardTools(bases, dialogue, { slots: ["1", "2"] });
    await withMedium(tools);
    await refusal(
      call(tools.recordSlot, { slot: "2", field: "format", value: "static" }),
    );
    await refusal(
      call(tools.recordSlot, { slot: "2", field: "format", value: "web" }),
    );
    dialogue.lastProposal = "Static, interactive web, video or scrollytelling?";
    dialogue.lastJournalist = "Static.";
    expect(
      await refusal(
        call(tools.recordSlot, { slot: "2", field: "format", value: "static" }),
      ),
    ).toBe("");
  });
});

describe("converse with a slot-rule refusal", () => {
  it("should ask the journalist the marked question the first time it sees it", async () => {
    const asked: string[] = [];
    let listener: (e: object) => void = () => {};
    let i = 0;
    const session = {
      subscribe: (l: (e: object) => void) => ((listener = l), () => {}),
      prompt: async () => {
        if (i++ === 0)
          listener({
            type: "tool_execution_end",
            toolName: "record_slot",
            isError: true,
            result: {
              content: [
                {
                  text: `slot 2's format was refused twice: ask the journalist "Static, interactive web, video or scrollytelling?", end your turn. ${SLOT_RULE_MARK}`,
                },
              ],
            },
          });
      },
      getLastAssistantText: () => "Done.",
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start.",
      journalist: { answer: async (q: string) => (asked.push(q), "Static.") },
      dialogue: { lastJournalist: "A chart.", lastProposal: "" },
      conversational: true,
      done: async () => asked.length > 0,
      gaps: async () => "",
      limits: { rounds: 3 },
      log: [],
    });
    expect(asked).toEqual([
      "Static, interactive web, video or scrollytelling?",
    ]);
  });
});
