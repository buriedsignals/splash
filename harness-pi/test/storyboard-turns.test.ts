// p1-repro-vietnam-clean-cooking (12B, 2026-12-01): the storyboard ran past its 20-minute cap. Four minutes went to the
// survey, which the model put to the journalist three times though it is the model's own record, and four to "Video.",
// which the model argued against twice before the harness made it call record_slot. A closed answer to a closed
// question is recorded by the harness; a survey question is not sent.
import { describe, expect, it } from "bun:test";
import { closedSlotAnswer, dictatedQuestion, heardAnswer, nextStep, surveyAsked } from "../src/tools/storyboard.ts";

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

  // sealed6-gr-summer-maxima (Qwen3.5-9B, 2026-12-11): a turn that explained the grounding in a paragraph, then asked the
  // claim's shape, was read as the limits question. The page printed "It is a maximum, for the column tmax_c" where the
  // journalist's missing days belonged, and their real limit was never asked for.
  const SHAPE_TURN = `The takeaway is recorded but grounding is **unverifiable** because the claim needs a specific period (not just "2024") to be checked against the data. The system also asks for hand fields.

Let me now ask the journalist about the shape of their claim:

**What shape is this claim — maximum, minimum, comparison between two named things, total, or none? And about which column?**`;
  it("should read the question a turn asks, not the words that explain it", () => {
    expect(heardAnswer([LIMITS_GAP], SHAPE_TURN, "A maximum, for tmax_c: Kalamata.")).toBeNull();
  });
  it("should still read a field's question after a paragraph", () => {
    expect(heardAnswer([LIMITS_GAP], "The claim is recorded. This data is checked.\n\n**What does this data NOT let you conclude?**", "Causes.")?.args.field).toBe("limits");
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

  // sealed6-gr-summer-maxima (12B, 2026-12-11): "Ελληνικά." went back to the model, which ran to its token cap, recorded
  // five answers again and asked for the language a second time: four of the storyboard's twenty minutes.
  for (const [said, code] of [["Ελληνικά.", "el"], ["Greek.", "el"], ["En français.", "fr"], ["Po polsku.", "pl"], ["In het Nederlands.", "nl"]] as const)
    it(`should read "${said}" as ${code}`, () => {
      expect(heardAnswer([LANGUAGE_GAP], "In which language is this piece published?", said)?.args).toEqual({ code });
    });

  it("should leave an answer that names two languages", () => {
    expect(heardAnswer([LANGUAGE_GAP], "In which language is this piece published?", "French and German.")).toBeNull();
  });

  it("should read a medium named in the journalist's language", () => {
    expect(["Ένα γράφημα.", "Un graphique.", "Ένας χάρτης."].map((a) => heardAnswer([NO_SLOT], "Should this be a chart, a map or an image?", a)?.args.value)).toEqual(["chart", "chart", "map"]);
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

// sealed6-gr-summer-maxima, 12B (2026-12-11): after each recorded answer the harness dictated the next question word for
// word, and the model spent 35 s copying it, seven times, in a storyboard its 20-minute cap cut one record short.
describe("a question the harness already holds word for word", () => {
  const CREDIT_GAP = 'credit is missing — ask the journalist "Who does this data come from, how do you credit them, and as of what date?", end your turn, then record_hand credit with their words';
  it("should be the next question when the first gap is the journalist's own words", () => {
    expect(dictatedQuestion([LIMITS_GAP, LANGUAGE_GAP])).toBe("What does this data NOT let you conclude?");
  });
  it("should be the families question", () => {
    expect(dictatedQuestion([INTENT_GAP])).toMatch(/^Comparison between categories/);
  });
  it("should leave the format to the model, which recommends one", () => {
    expect(dictatedQuestion([FORMAT_GAP])).toBeUndefined();
  });
  it("should leave the survey and the medium to the model", () => {
    expect(dictatedQuestion([NO_SLOT, SURVEY])).toBeUndefined();
  });

  const run = async (answers: Record<string, string>, recorded: (a: string) => string | undefined) => {
    const { converse } = await import("../src/conversation.ts");
    const open = [LIMITS_GAP, CREDIT_GAP];
    const sent: string[] = [];
    const heard: string[] = [];
    await converse({
      session: { subscribe: () => () => {}, prompt: async (t: string) => void sent.push(t), getLastAssistantText: () => (sent.length > 1 ? "I recommend the first. Which one?" : "What does the reader compare it to?"), abort: async () => {} } as never,
      first: "Start.",
      journalist: { answer: async (q: string) => (heard.push(q), answers[q] ?? "The other five stations.") },
      dialogue: { lastJournalist: "", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => "",
      limits: { rounds: 2 },
      log: [],
      onAnswer: async (a) => {
        const r = recorded(a);
        if (r && heard.length > 1) open.shift();
        return r;
      },
      nextQuestion: async () => dictatedQuestion(open),
    });
    return { sent, heard };
  };
  const answers = { "What does this data NOT let you conclude?": "Days are missing.", "Who does this data come from, how do you credit them, and as of what date?": "NOAA, 2026." };
  it("should be put to the journalist by the harness, one after the other", async () => {
    const { heard } = await run(answers, (a) => `recorded ${a}`);
    expect(heard.slice(1, 3)).toEqual(Object.keys(answers));
  });
  it("should reach the model with every question, its answer and the last record", async () => {
    const { sent } = await run(answers, (a) => `recorded ${a}`);
    expect(sent[1]).toMatch(/^The other five stations\.[\s\S]*NOT let you conclude\?" — "Days are missing\."[\s\S]*as of what date\?" — "NOAA, 2026\."[\s\S]*recorded NOAA, 2026\.$/);
  });
  it("should show the journalist the menu the last record built, above the model's words", async () => {
    const { heard } = await run(answers, (a) => (a === "NOAA, 2026." ? "recorded. Show the journalist this menu, then ask which one:\n- **Box plot** (web)" : `recorded ${a}`));
    expect(heard[3]).toMatch(/^The candidates, as recorded:\n- \*\*Box plot\*\* \(web\)\n\nI recommend the first/);
  });
  it("should stop at an answer the harness cannot record and leave it to the model", async () => {
    const { sent, heard } = await run(answers, (a) => (a === "Days are missing." ? undefined : `recorded ${a}`));
    expect(heard[2]).toBe("I recommend the first. Which one?");
    expect(sent[1]).toMatch(/"Days are missing\."[\s\S]*not recorded/);
  });
});
