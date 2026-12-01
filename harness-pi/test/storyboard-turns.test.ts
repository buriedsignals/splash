// p1-repro-vietnam-clean-cooking (12B, 2026-12-01): the storyboard ran past its 20-minute cap. Four minutes went to the
// survey, which the model put to the journalist three times though it is the model's own record, and four to "Video.",
// which the model argued against twice before the harness made it call record_slot. A closed answer to a closed
// question is recorded by the harness; a survey question is not sent.
import { describe, expect, it } from "bun:test";
import { closedSlotAnswer, surveyAsked } from "../src/tools/storyboard.ts";

const FORMAT_GAP = 'slot 1: format is missing — ask the journalist "Static, interactive web, video or scrollytelling?"';
const NO_SLOT = 'no slot yet — survey what this data could show, then ask the journalist "Should this be a chart, a map or an image?"';
const SURVEY = "the survey of other subjects (record_subject) is not recorded";

describe("a closed answer to the slot question that is open", () => {
  it("should read Video. as format video", () => {
    expect(closedSlotAnswer([FORMAT_GAP], "Video.")).toEqual({ field: "format", value: "video" });
  });

  it("should read Interactive web. as format web", () => {
    expect(closedSlotAnswer([FORMAT_GAP], "Interactive web.")).toEqual({ field: "format", value: "web" });
  });

  it("should read A chart. as medium chart while no slot exists", () => {
    expect(closedSlotAnswer([NO_SLOT, SURVEY], "A chart.")).toEqual({ field: "medium", value: "chart" });
  });

  it("should leave a sentence to the model", () => {
    expect(closedSlotAnswer([FORMAT_GAP], "Video, but only if it stays under a minute.")).toBeNull();
  });

  it("should leave a sentence written without punctuation to the model", () => {
    expect(closedSlotAnswer([FORMAT_GAP], "Video if it stays short")).toBeNull();
  });

  it("should leave an answer that fits no open slot question", () => {
    expect(closedSlotAnswer([FORMAT_GAP], "A chart.")).toBeNull();
  });

  it("should leave a closed answer while a hand question is open", () => {
    expect(closedSlotAnswer(["placement is missing", FORMAT_GAP], "Video.")).toBeNull();
  });
});

describe("a survey put to the journalist", () => {
  it("should be held back while the survey is the model's to record", () => {
    expect(
      surveyAsked("We could also show the progress of other nations. Would you like that angle?", [NO_SLOT, SURVEY]),
    ).toBeTruthy();
  });

  it("should let the medium question through", () => {
    expect(surveyAsked("Should this be a chart, a map or an image?", [NO_SLOT, SURVEY])).toBeUndefined();
  });

  it("should let questions through once the survey is recorded", () => {
    expect(surveyAsked("Would you like that angle?", [NO_SLOT])).toBeUndefined();
  });

  it("should let questions through while the journalist's hand is open", () => {
    expect(surveyAsked("Where should we position this graphic?", ["placement is missing", SURVEY])).toBeUndefined();
  });
});

describe("converse with an answer the harness records", () => {
  const prompts = async (onAnswer?: (a: string) => Promise<string | undefined>) => {
    const { converse } = await import("../src/conversation.ts");
    const sent: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void sent.push(text),
      getLastAssistantText: () => `Video is not reachable for this chart. Static, web or scrolly? (turn ${sent.length})`,
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Start the storyboard.",
      journalist: { answer: async () => "Video." },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => FORMAT_GAP,
      limits: { rounds: 4 },
      log: [],
      onAnswer,
    });
    return sent;
  };

  it("should hand the model the answer with what the harness recorded from it", async () => {
    const sent = await prompts(async () => 'recorded slot 1 format "video"');
    expect(sent[1]).toBe('Video.\n\n[harness] recorded slot 1 format "video"');
  });

  it("should hand the bare answer when the harness recorded nothing", async () => {
    const sent = await prompts(async () => undefined);
    expect(sent[1]).toBe("Video.");
  });
});
