// p1-repro-vietnam-clean-cooking (12B, 2026-12-01): the storyboard ran past its 20-minute cap. Four minutes went to the
// survey, which the model put to the journalist three times though it is the model's own record, and four to "Video.",
// which the model argued against twice before the harness made it call record_slot. A closed answer to a closed
// question is recorded by the harness; a survey question is not sent.
import { describe, expect, it } from "bun:test";
import { closedSlotAnswer, heardAnswer, nextStep, surveyAsked } from "../src/tools/storyboard.ts";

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

// The same run spent two model turns on each of the journalist's six hand answers and the language: ask, then copy the
// answer into record_hand word for word. The copy is the harness's.
const SUBJECT_GAP = 'subject is missing — ask the journalist "In this data, who is the subject of your piece?", end your turn, then record_hand subject with their words';
const LIMITS_GAP = 'limits is missing — ask the journalist "What does this data NOT let you conclude?", end your turn, then record_hand limits with their words';
const LANGUAGE_GAP = 'language is missing — ask the journalist "In which language is this piece published?", end your turn, then call record_language with the two-letter code of their answer (fr, de, en…)';

// sealed6-pl-mix-change run 4 (12B, 2026-12-02): the journalist answered the families question in Polish; the student
// recommended a chart in prose and never recorded the intent, and the step stopped with no record in 12 turns.
const INTENT_GAP = 'slot 1: intent is missing — ask the journalist "Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?", then record_slot 1 intent';

describe("an answer to the families question the turn asked", () => {
  it("should record the journalist's words as the slot's intent, in their language", () => {
    expect(
      heardAnswer(
        [INTENT_GAP],
        "Should this be a comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?",
        "Sekwencja zmian: jak z jednej sumy dochodzi się do drugiej.",
      ),
    ).toEqual({ tool: "record_slot", args: { slot: "1", field: "intent", value: "Sekwencja zmian: jak z jednej sumy dochodzi się do drugiej." } });
  });

  it("should leave an intent already recorded", () => {
    expect(
      heardAnswer([LIMITS_GAP], "Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?", "Change over time."),
    ).toBeNull();
  });
});

describe("an answer to the hand question the turn asked", () => {
  it("should record the journalist's words under the field asked", () => {
    expect(heardAnswer([SUBJECT_GAP, LIMITS_GAP], "In this data, who is the subject of your piece?", "Vietnam.")).toEqual({
      tool: "record_hand",
      args: { field: "subject", value: "Vietnam." },
    });
  });

  it("should record under the field asked, not the first one open", () => {
    expect(heardAnswer([SUBJECT_GAP, LIMITS_GAP], "What does this data NOT let you conclude?", "Causes.")?.args).toEqual({
      field: "limits",
      value: "Causes.",
    });
  });

  it("should leave an answer to a field already recorded", () => {
    expect(heardAnswer([LIMITS_GAP], "In this data, who is the subject of your piece?", "Vietnam.")).toBeNull();
  });

  it("should leave an answer to a question no field asks", () => {
    expect(heardAnswer([SUBJECT_GAP], "Shall we look at the data together?", "Vietnam.")).toBeNull();
  });

  it("should leave a journalist who does not know", () => {
    expect(heardAnswer([SUBJECT_GAP], "In this data, who is the subject of your piece?", "I don't know.")).toBeNull();
  });

  it("should leave a journalist who answers with a question", () => {
    expect(heardAnswer([SUBJECT_GAP], "In this data, who is the subject of your piece?", "Which rows do you have?")).toBeNull();
  });

  it("should record a named language as its code", () => {
    expect(heardAnswer([LANGUAGE_GAP], "In which language is this piece published?", "English.")).toEqual({
      tool: "record_language",
      args: { code: "en" },
    });
  });

  it("should leave a language it cannot name a code for", () => {
    expect(heardAnswer([LANGUAGE_GAP], "In which language is this piece published?", "Klingon.")).toBeNull();
  });

  it("should still read a closed slot answer", () => {
    expect(heardAnswer([FORMAT_GAP], "Static, interactive web, video or scrollytelling?", "Video.")).toEqual({
      tool: "record_slot",
      args: { slot: "1", field: "format", value: "video" },
    });
  });
});

// After "A chart." was recorded by the harness the 12B called record_slot medium again, and after "Video." record_slot
// format again: a turn each. The note leads with the one thing to do next.
describe("the next step after a recorded answer", () => {
  it("should name the next question to ask", () => {
    expect(nextStep(`recorded subject. Still open (2): ${LIMITS_GAP} | ${LANGUAGE_GAP}`)).toBe(
      'ask the journalist "What does this data NOT let you conclude?" and end your turn',
    );
  });

  it("should name the gap itself when it asks no question", () => {
    expect(nextStep("recorded slot 1 intent. Still open (1): slot 1: no treatment chosen — call show_candidates")).toBe(
      "slot 1: no treatment chosen — call show_candidates",
    );
  });

  it("should say nothing when nothing is open", () => {
    expect(nextStep("recorded credit. Gate 2 can close.")).toBeUndefined();
  });
});
