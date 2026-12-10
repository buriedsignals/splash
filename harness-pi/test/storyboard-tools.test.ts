import { beforeEach, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Bases } from "../src/tools/fs.ts";
import {
  assertJournalistOwns,
  type Dialogue,
  storyboardTools,
} from "../src/tools/storyboard.ts";
import { parseStoryboard } from "../../skills/splash/scripts/gate-contract.mjs";

const CHECKOUT = resolve(import.meta.dirname, "../..");
const SOURCE = join(CHECKOUT, "stories/stress-p-transport-ridership/source");
const TAKEAWAY =
  "Lisboa alone carries 214 of the 394 million trips these six Portuguese city networks recorded in 2025 — more than twice Porto's 96 million.";
const call = (tool: { execute: Function }, params: object) =>
  tool.execute("t1", params, undefined, undefined, undefined);

let bases: Bases;
let dialogue: Dialogue;
const meta = () =>
  parseStoryboard(readFileSync(join(bases.storyDir, "STORYBOARD.md"), "utf8"))
    .meta as Record<string, any>;

beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), "splash-storyboard-"));
  const storyDir = join(root, "stories", "demo");
  mkdirSync(storyDir, { recursive: true });
  cpSync(SOURCE, join(storyDir, "source"), { recursive: true });
  bases = { root, storyDir };
  dialogue = { lastJournalist: "", lastProposal: "" };
});

describe("journalist ownership", () => {
  it("should refuse an intent that swaps the journalist's one telling word (places → categories, sealed2-fr-europe-lowest)", () => {
    expect(() =>
      assertJournalistOwns("intent", "Comparison between categories", {
        lastJournalist: "Comparison between places.",
        lastProposal: "",
      }),
    ).toThrow(/Comparison between places/);
  });

  // sealed5-br-northeast-top rerun (Gemma 12B, 2026-11-30): "static" recorded six times over two sessions after "A chart.";
  // the refusal named no question, so the harness never asked it for the student.
  it("should hand over the format question when the format is not the journalist's", () => {
    expect(() =>
      assertJournalistOwns("format", "static", { lastJournalist: "A chart.", lastProposal: "" }),
    ).toThrow(/ask the journalist "Static, interactive web, video or scrollytelling\?"/);
  });

  // The same run, next session: "Comparison between categories" recorded after "Yes." to a bar chart; nobody asked.
  it("should hand over the intent question when the intent is not the journalist's", () => {
    expect(() =>
      assertJournalistOwns("intent", "Comparison between categories", { lastJournalist: "Yes.", lastProposal: "" }),
    ).toThrow(/ask the journalist "Comparison between categories, change over time/);
  });

  it("should accept an intent recorded in the journalist's own words", () => {
    expect(() =>
      assertJournalistOwns("intent", "Comparison between places", {
        lastJournalist: "Comparison between places.",
        lastProposal: "",
      }),
    ).not.toThrow();
  });

  it("should accept a value that is the journalist's own words", () => {
    expect(() =>
      assertJournalistOwns(
        "subject",
        "Lisboa, the network the article opens on",
        {
          lastJournalist:
            "The subject is Lisboa, the network the article opens on.",
          lastProposal: "",
        },
      ),
    ).not.toThrow();
  });

  it("should accept a proposal the journalist said yes to", () => {
    expect(() =>
      assertJournalistOwns("comparison", "Porto's 96 million trips", {
        lastJournalist: "Yes, that works.",
        lastProposal:
          "I propose comparing it to Porto's 96 million trips. Does that work?",
      }),
    ).not.toThrow();
  });

  it("should say when a proposal was left unanswered because the journalist answered another question", () => {
    expect(() =>
      assertJournalistOwns("medium", "chart", {
        lastJournalist: "Static.",
        lastProposal:
          "I recommend a chart as the medium. Static, web or video?",
      }),
    ).toThrow(/record exactly those words.*Shall I record medium: chart/);
  });

  it("should ask for the journalist's exact words when the value wraps them in additions", () => {
    expect(() =>
      assertJournalistOwns(
        "intent",
        "change over time of pedelec deaths in Germany from 2014 to 2025",
        {
          lastJournalist: "Change over time.",
          lastProposal:
            "Is the intent a change over time of pedelec deaths in Germany from 2014 to 2025?",
        },
      ),
    ).toThrow(/in the journalist's words exactly.*Change over time/);
  });

  it("should not take a one-word earlier answer as the wrapped answer", () => {
    expect(() =>
      assertJournalistOwns("medium", "chart for the line", {
        lastJournalist: "Static.",
        lastProposal: "",
        history: [{ proposal: "Chart, map or image?", answer: "A chart." }],
      }),
    ).not.toThrow(/without additions/);
  });

  it("should accept an answer written in Arabic script", () => {
    expect(() =>
      assertJournalistOwns("subject", "محافظة تونس", {
        lastJournalist: "محافظة تونس",
        lastProposal: "",
      }),
    ).not.toThrow();
  });

  it("should refuse a value the journalist never gave, naming what they actually said", () => {
    expect(() =>
      assertJournalistOwns("subject", "The transport networks of six cities", {
        lastJournalist: "Unattributed, as of 2026-08-21.",
        lastProposal: "",
      }),
    ).toThrow(
      /subject must be the journalist's own words.*Unattributed.*who is the subject/,
    );
  });
});

describe("storyboard tools", () => {
  it("should record the takeaway with the grounding verdict computed from the data", async () => {
    dialogue.lastJournalist = TAKEAWAY;
    await call(storyboardTools(bases, dialogue).recordTakeaway, {
      sentence: TAKEAWAY,
    });
    expect(meta().takeaway).toBe(TAKEAWAY);
    expect(meta().grounding).toBe("supported");
  });

  // stress-x (Qwen3.5-9B, 2026-11-12): "Yes, that is the piece: Tunis governorate consumes the most water." confirmed the
  // restitution; recorded as the takeaway, it replaced the journalist's Arabic sentence and its 142 million.
  it("should refuse a yes to the reading of the article as the takeaway, giving the question to ask", async () => {
    dialogue.lastProposal = "Here is what I read in the article: 1. Tunis leads. Is that the piece?";
    dialogue.lastJournalist = `Yes, that is the piece: ${TAKEAWAY}`;
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: TAKEAWAY }),
    ).rejects.toThrow(/confirms your reading of the article.*In one sentence, in your own words/);
  });

  // sealed3-ur-china-india (12B on Osaurus, 2026-11-27): the same yes, refused once, was recorded on the fourth try
  // because the model's question before it said "record the takeaway with your override" — the word, not the question.
  it("should refuse a yes to the reading even when the question before it names the takeaway", async () => {
    dialogue.lastProposal = "The data shows other figures. Would you like to correct the sentence, or should I record the takeaway with your override?";
    dialogue.lastJournalist = `Yes, that is the piece: ${TAKEAWAY}`;
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: TAKEAWAY }),
    ).rejects.toThrow(/confirms your reading of the article/);
  });

  it("should refuse a yes to the reading recorded a turn late", async () => {
    dialogue.history = [{ proposal: "Here is what I read in the article: 1. Tunis leads. Is that the piece?", answer: `Yes, that is the piece: ${TAKEAWAY}` }];
    dialogue.lastProposal = "Who is the subject of your piece?";
    dialogue.lastJournalist = "Tunis governorate.";
    try {
      await expect(
        call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: TAKEAWAY }),
      ).rejects.toThrow(/confirms your reading of the article/);
    } finally {
      dialogue.history = undefined;
    }
  });

  it("should record a takeaway given in answer to the takeaway question", async () => {
    dialogue.lastProposal = "In one sentence, in your own words, what should the reader keep from this graphic?";
    dialogue.lastJournalist = TAKEAWAY;
    await call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: TAKEAWAY });
    expect(meta().takeaway).toBe(TAKEAWAY);
  });

  it("should not write STORYBOARD.md when the takeaway is not the journalist's", async () => {
    dialogue.lastJournalist = "Landscape.";
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, {
        sentence: TAKEAWAY,
      }),
    ).rejects.toThrow(/takeaway must be the journalist's own words/);
    expect(existsSync(join(bases.storyDir, "STORYBOARD.md"))).toBe(false);
  });

  // sealed2-fr-europe-lowest run 10 (Qwen3.5-9B, 2026-11-25): the subject question was never asked; the student wrote
  // "fertility rates in Europe, specifically Ukraine and Malta" and it passed on its overlap with the takeaway answer.
  it("should refuse a hand field lifted from the journalist's takeaway, giving the field's question", async () => {
    dialogue.lastProposal = "In one sentence, in your own words, what should the reader keep from this graphic?";
    dialogue.lastJournalist = TAKEAWAY;
    const tools = storyboardTools(bases, dialogue);
    await call(tools.recordTakeaway, { sentence: TAKEAWAY });
    await expect(call(tools.recordHand, { field: "subject", value: "Lisboa's trips, more than twice Porto's" })).rejects.toThrow(
      /not from their takeaway.*who is the subject/i,
    );
  });

  it("should record a hand field the journalist answered after the takeaway", async () => {
    dialogue.lastProposal = "In one sentence, in your own words, what should the reader keep from this graphic?";
    dialogue.lastJournalist = TAKEAWAY;
    const tools = storyboardTools(bases, dialogue);
    await call(tools.recordTakeaway, { sentence: TAKEAWAY });
    dialogue.history = [{ proposal: dialogue.lastProposal, answer: TAKEAWAY }];
    dialogue.lastProposal = "In this data, who is the subject of your piece?";
    dialogue.lastJournalist = "Lisboa's network.";
    await call(tools.recordHand, { field: "subject", value: "Lisboa's network." });
    expect(meta().subject).toBe("Lisboa's network.");
  });

  it("should record limits as 'none' without requiring the journalist's words", async () => {
    dialogue.lastJournalist = "I see no limit.";
    await call(storyboardTools(bases, dialogue).recordHand, {
      field: "limits",
      value: "none",
    });
    expect(meta().limits).toBe("none");
  });

  it("should create the slot and record whether its format is reachable", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "medium",
      value: "chart",
    });
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "format",
      value: "static",
    });
    const slot = meta().slots[0];
    expect(slot.medium).toBe("chart");
    expect(slot.reachable).toBe("yes");
  });

  // sealed2-fr-france-italie (12B, 2026-11-25): "Un graphique." was refused as the medium chart, and the model
  // spent four turns asking the journalist to confirm a word they had already said.
  it("should record the medium chart when the journalist answers in their language", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastProposal = "Should this be a chart, a map, or an image?";
    dialogue.lastJournalist = "Un graphique.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    expect(meta().slots[0].medium).toBe("chart");
  });

  it("should record the format code when the model passes the journalist's words for it", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "medium",
      value: "chart",
    });
    dialogue.lastJournalist = "Interactive web.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "format",
      value: "interactive web",
    });
    expect(meta().slots[0].format).toBe("web");
  });

  it("should refuse a medium the journalist never named", async () => {
    const tools = storyboardTools(bases, {
      lastJournalist: "A chart.",
      history: [{ said: "Which medium?", answer: "A chart." }],
    } as never);
    await expect(
      call(tools.recordSlot, { slot: "1", field: "medium", value: "map" }),
    ).rejects.toThrow(
      /the journalist has not named a medium.*Ask them whether this slot is a chart, a map or an image, and end your turn/,
    );
  });

  // sealed6-gr-summer-maxima (12B, 2026-12-03): "Ένα γράφημα." (a chart) was answered twice, and record_slot medium
  // chart was refused twice as a medium the journalist never named: the check read English words only.
  it("should record a medium the journalist named in Greek", async () => {
    const tools = storyboardTools(bases, {
      lastJournalist: "Ένα γράφημα.",
      history: [{ said: "Γράφημα, χάρτης ή εικόνα;", answer: "Ένα γράφημα." }],
    } as never);
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    expect(meta().slots[0].medium).toBe("chart");
  });

  // sealed6-me-water-stress (qwen3.5-9b, 2026-12-09): record_slot producer took "Comparison between places", then
  // "Custom" as written; the gate wants custom or datawrapper, and the storyboard stopped at its 20-minute cap.
  it("should store a producer the journalist named, in the toolchain's spelling", async () => {
    const tools = storyboardTools(bases, {
      lastJournalist: "Custom.",
      history: [{ said: "Custom or Datawrapper?", answer: "Custom." }],
    } as never);
    await call(tools.recordSlot, { slot: "1", field: "producer", value: "Custom" });
    expect(meta().slots[0].producer).toBe("custom");
  });

  it("should refuse a producer that is neither custom nor datawrapper", async () => {
    const tools = storyboardTools(bases, {
      lastJournalist: "Custom.",
      history: [{ said: "Custom or Datawrapper?", answer: "Custom." }],
    } as never);
    await expect(call(tools.recordSlot, { slot: "1", field: "producer", value: "Comparison between places" })).rejects.toThrow(/producer is custom or datawrapper/);
  });

  it("should drop a size recorded for a format that takes none", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "medium",
      value: "chart",
    });
    dialogue.lastJournalist = "Landscape.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "size",
      value: "landscape",
    });
    dialogue.lastJournalist = "Interactive web.";
    await call(tools.recordSlot, { slot: "1", field: "format", value: "web" });
    expect(meta().slots[0].size).toBeUndefined();
  });

  it("should refuse a 'none' subject by naming the data's columns to survey", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordSubject, {
        id: "none",
        learns: "nothing",
        medium: "none",
        format: "none",
      }),
    ).rejects.toThrow(/not a subject.*columns: city, trips_millions/);
  });

  // stress-v (2026-11-12): the id was a real angle, medium and format were "none"; the refusal blamed the id,
  // and the 12B renamed the id three times until the step stopped.
  it("should name medium and format, with a value that works, when only they are 'none'", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordSubject, {
        id: "china-vs-others-comparison",
        learns: "China emits more than the next five together.",
        medium: "none",
        format: "none",
      }),
    ).rejects.toThrow(/medium "none".*"chart".*format "none".*"static"/);
  });

  it("should accept 'learn' for learns, the spelling the 12B writes", async () => {
    await call(storyboardTools(bases, dialogue).recordSubject, {
      id: "network-length",
      learn: "Porto's network is the longest per resident.",
      medium: "chart",
      format: "static",
    });
    expect(readFileSync(join(bases.storyDir, "SUBJECTS.md"), "utf8")).toContain(
      "Porto's network is the longest per resident.",
    );
  });

  it("should own a format code the journalist named in other words", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "medium",
      value: "chart",
    });
    dialogue.lastJournalist = "Scrollytelling.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "format",
      value: "scrollytelling",
    });
    expect(meta().slots[0].format).toBe("scrolly");
  });

  it("should refuse a field outside the slot vocabulary", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordSlot, {
        slot: "1",
        field: "colour",
        value: "red",
      }),
    ).rejects.toThrow(/field must be one of/);
  });

  // sealed2-fr-world-halved (12B, 2026-11-24): record_slot effectiveDate was refused with the slot vocabulary only,
  // and the turn ended on an apology instead of record_hand.
  it("should name record_hand when record_slot is given a hand field", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordSlot, {
        slot: "1",
        field: "effectiveDate",
        value: "22 October 2025",
      }),
    ).rejects.toThrow(/record_hand with field "effectiveDate"/);
  });

  // sealed2-fr-europe-lowest (Qwen3.5-9B, 2026-11-25): record_hand intent was refused with the hand vocabulary only,
  // twice, and the storyboard ran out its 20 minutes one question short of the treatment.
  it("should name record_slot when record_hand is given a slot field", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordHand, { field: "intent", value: "Comparison between places" }),
    ).rejects.toThrow(/record_slot with slot "1", field "intent"/);
  });
});

describe("claim shape", () => {
  it("should record a comparison the journalist described", async () => {
    dialogue.lastJournalist =
      "It is a comparison, about the column trips_millions: Lisboa against Porto.";
    await call(storyboardTools(bases, dialogue).recordClaim, {
      shape: "comparison",
      column: "trips_millions",
      entity: "Lisboa",
      versus: "Porto",
      direction: "greater",
    });
    expect(meta().claimShape).toBe("comparison");
  });

  it("should refuse a comparison with no second row, with Splash's own reason", async () => {
    dialogue.lastJournalist = "A comparison about trips_millions.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, {
        shape: "comparison",
        column: "trips_millions",
        entity: "Lisboa",
      }),
    ).rejects.toThrow(/without claimVersus/);
  });

  it("should refuse a column that is not in the data", async () => {
    dialogue.lastJournalist = "A comparison about trips: Lisboa against Porto.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, {
        shape: "comparison",
        column: "trips",
        entity: "Lisboa",
        versus: "Porto",
        direction: "greater",
      }),
    ).rejects.toThrow(/"trips" is not a column.*trips_millions/);
  });

  it("should record shape none when the journalist refused every shape in French", async () => {
    dialogue.lastProposal =
      "Is the claim a maximum, a minimum, a comparison or a total — or none of these?";
    dialogue.lastJournalist =
      "Aucune de ces formes : c'est une progression commune et un lien entre point de départ et avancée.";
    await call(storyboardTools(bases, dialogue).recordClaim, { shape: "none" });
    expect(meta().claimShape).toBe("none");
  });

  it("should record a comparison the journalist named in French", async () => {
    dialogue.lastJournalist =
      "C'est une comparaison sur trips_millions : Lisboa contre Porto, Lisboa plus grand.";
    await call(storyboardTools(bases, dialogue).recordClaim, {
      shape: "comparison",
      column: "trips_millions",
      entity: "Lisboa",
      versus: "Porto",
      direction: "greater",
    });
    expect(meta().claimShape).toBe("comparison");
  });

  it("should still refuse a shape the journalist did not name", async () => {
    dialogue.lastProposal = "Is the claim a maximum?";
    dialogue.lastJournalist = "Aucune de ces formes.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, {
        shape: "maximum",
        column: "trips_millions",
        entity: "Lisboa",
      }),
    ).rejects.toThrow(/did not accept/);
  });

  // stress-v (Qwen3.5-9B, 2026-11-12): "None of those: it compares China with the sum…" refused "comparison" three times
  // with "Shall I record claim shape: comparison?", which the journalist answered with the same sentence.
  it("should name the shape the journalist's answer gives when it refuses another", async () => {
    dialogue.lastProposal = "Is this a maximum, a minimum, a comparison or a total?";
    dialogue.lastJournalist = "None of those: it compares China with the sum of the next five countries. China is greater.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, { shape: "comparison", column: "trips_millions", entity: "Lisboa", versus: "Porto", direction: "greater" }),
    ).rejects.toThrow(/did not accept.*names the shape "none".*record shape none/);
  });

  it("should name shape none when versus is a sum of several rows", async () => {
    dialogue.lastProposal = "Shall I record claim shape: comparison, Lisboa greater than Porto and Braga together?";
    dialogue.lastJournalist = "Yes.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, { shape: "comparison", column: "trips_millions", entity: "Lisboa", versus: "Porto,Braga (sum)", direction: "greater" }),
    ).rejects.toThrow(/several rows, not one.*record shape none/i);
  });

  // stress-ad (2026-11-12): the claim was beds per resident, recorded as shape none with no column, and the E4B drew
  // absolute beds under a "third per resident" title — no guard knew the measure. Code reads it from the answer.
  it("should record the ratio the journalist named as one column divided by another", async () => {
    dialogue.lastJournalist =
      "None of those: it is a ranking by trips per resident, which the data gives as trips_millions divided by population.";
    await call(storyboardTools(bases, dialogue).recordClaim, { shape: "none" });
    expect(meta().claimRatio).toBe("trips_millions / population");
  });

  it("should record no ratio when the answer divides nothing", async () => {
    dialogue.lastJournalist = "None of those: it is a ranking.";
    await call(storyboardTools(bases, dialogue).recordClaim, { shape: "none" });
    expect(meta().claimRatio).toBeUndefined();
  });

  // sealed2-fr-korea-lowest (12B, Osaurus, 2026-11-24): the journalist answered "a minimum … in 2023: Macao", the model
  // recorded South Korea from the takeaway, and the craft's check() refused every render for 15 minutes.
  it("should refuse an extreme the data gives to the row the journalist named, and name that row", async () => {
    dialogue.lastJournalist = "It is a maximum, about the column trips_millions in 2025: Lisboa.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, { shape: "maximum", column: "trips_millions", entity: "Porto" }),
    ).rejects.toThrow(/Lisboa.*214.*record entity "Lisboa"/);
  });

  it("should record the extreme the data gives to the named row", async () => {
    dialogue.lastJournalist = "It is a maximum, about the column trips_millions in 2025: Lisboa.";
    await call(storyboardTools(bases, dialogue).recordClaim, { shape: "maximum", column: "trips_millions", entity: "Lisboa" });
    expect(meta().claimEntity).toBe("Lisboa");
  });

  it("should leave an extreme to the craft when the row holding it is one the journalist never named", async () => {
    dialogue.lastJournalist = "It is a maximum, about the column trips_millions: Porto.";
    await call(storyboardTools(bases, dialogue).recordClaim, { shape: "maximum", column: "trips_millions", entity: "Porto" });
    expect(meta().claimEntity).toBe("Porto");
  });

  it("should refuse an entity that is not a row of the data", async () => {
    dialogue.lastJournalist = "A maximum, Lisbon, trips_millions.";
    await expect(
      call(storyboardTools(bases, dialogue).recordClaim, {
        shape: "maximum",
        column: "trips_millions",
        entity: "Lisbon",
      }),
    ).rejects.toThrow(/"Lisbon" is not a row/);
  });
});

describe("treatment chosen a turn late", () => {
  it("should accept the treatment the journalist named before answering the producer question", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Bar and column", why: "a" },
        { type: "Treemap", why: "b" },
      ],
    });
    dialogue.history = [{ proposal: "Which one?", answer: "Bar and column." }];
    dialogue.lastJournalist = "Custom.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "chosen",
      value: "Bar and column",
    });
    expect(meta().slots[0].chosen).toBe("Bar and column");
  });
});

describe("no menu yet", () => {
  it("should build and record a two-idea menu when the journalist named a drawable type and none was shown", async () => {
    const tools = await withFormat();
    dialogue.lastJournalist = "Bar and column.";
    await expect(
      call(tools.recordSlot, {
        slot: "1",
        field: "chosen",
        value: "Bar and column",
      }),
    ).rejects.toThrow(/harness recorded this menu.*Bar and column.*Treemap/s);
    expect([meta().slots[0].candidates, meta().slots[0].chosen]).toEqual([
      ["Bar and column", "Treemap"],
      undefined,
    ]);
  });
});

describe("a menu the harness recorded", () => {
  // sealed5-cc-indonesia-rise (12B, 2026-11-30): the model recorded Area on the "Yes." given before the menu existed.
  const recorded = async () => {
    const tools = await withFormat();
    dialogue.lastProposal = "Would you like to go with the Bar and column?";
    dialogue.lastJournalist = "Yes.";
    await expect(call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column" })).rejects.toThrow(
      /harness recorded this menu/,
    );
    return tools;
  };

  it("should refuse a pick before the journalist has answered that menu", async () => {
    const tools = await recorded();
    await expect(call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column" })).rejects.toThrow(
      /has not seen the menu the harness recorded/,
    );
  });

  it("should record the pick the journalist gives once they have seen that menu", async () => {
    const tools = await recorded();
    dialogue.history = [{ proposal: dialogue.lastProposal, answer: dialogue.lastJournalist }];
    dialogue.lastProposal = "Which one?";
    dialogue.lastJournalist = "Bar and column.";
    await call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column" });
    expect(meta().slots[0].chosen).toBe("Bar and column");
  });

  it("should not tell the journalist they named a type only the model proposed", async () => {
    const tools = await withFormat();
    dialogue.lastProposal = "Would you like to go with the Bar and column?";
    dialogue.lastJournalist = "Yes.";
    const refusal = await call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column" }).catch((e: Error) => e.message);
    expect(refusal).not.toContain("the type the journalist named");
  });
});

describe("the journalist chose another type", () => {
  it("should record the type the journalist chose off the menu, putting it on the menu", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Diverging bar", why: "a" },
        { type: "Bar and column", why: "b" },
      ],
    });
    dialogue.lastJournalist = "Line.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "chosen",
      value: "Diverging bar",
    });
    expect([meta().slots[0].chosen, meta().slots[0].candidates]).toEqual([
      "Line",
      ["Diverging bar", "Bar and column", "Line"],
    ]);
  });
});

describe("the journalist's named type outlasts a later yes", () => {
  it("should record the journalist's named type, not the model's substitute they later said yes to", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Area (and stacked area)", why: "a" },
        { type: "Bar and column", why: "b" },
      ],
    });
    dialogue.history = [{ proposal: "Which treatment?", answer: "Line." }];
    dialogue.lastProposal =
      "Line is not in the menu; shall we use Area instead?";
    dialogue.lastJournalist = "Yes.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "chosen",
      value: "Area (and stacked area)",
    });
    expect(meta().slots[0].chosen).toBe("Line");
  });
});

describe("the journalist's named format outlasts a later yes", () => {
  // sealed2-fr-korea-lowest (12B, Osaurus, 2026-11-24): the journalist answered "Video.", the 12B told them video was not
  // available for this chart (false, and no tool said so), recommended static, and recorded it on their "Yes.".
  it("should refuse the model's substitute format and name the journalist's", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    dialogue.history = [{ proposal: "Static, interactive web, video or scrollytelling?", answer: "Video." }];
    dialogue.lastProposal = "Video is not available for this chart. I recommend going with a **static** format. Shall we?";
    dialogue.lastJournalist = "Yes.";
    await expect(call(tools.recordSlot, { slot: "1", field: "format", value: "static" })).rejects.toThrow(
      /the journalist chose video.*record format video/,
    );
  });
});

describe("a format that is none of the four", () => {
  // sealed2-fr-europe-lowest, the 12B (2026-11-24): the journalist answered the medium « A map. » and the student
  // recorded format "map" three times; the refusal listed the formats but never said to ask.
  it("should tell the student to ask the format question when it records the medium as the format", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A map.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "map" });
    await expect(call(tools.recordSlot, { slot: "1", field: "format", value: "map" })).rejects.toThrow(
      /ask the journalist "Static, interactive web, video or scrollytelling\?".*end your turn/,
    );
  });
});

describe("chosen before format", () => {
  it("should record the interaction when the format arrives after the treatment", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "medium",
      value: "chart",
    });
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Bar and column", why: "a" },
        { type: "Treemap", why: "b" },
      ],
    }).catch(() => {});
    await mutateFixture({ candidates: ["Bar and column", "Treemap"] });
    dialogue.lastJournalist = "Bar and column.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "chosen",
      value: "Bar and column",
    });
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "format",
      value: "static",
    });
    expect(meta().slots[0].interaction).toBe("none");
  });

  // Osaurus run 2026-11-08: with the interaction already recorded, the MLX 12B asked to record it again three
  // times, each refused, and the storyboard session stopped on "same failure 3x".
  it("should answer a repeated interaction as already recorded, not refuse it", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    await mutateFixture({ candidates: ["Bar and column", "Treemap"] });
    dialogue.lastJournalist = "Bar and column.";
    await call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column" });
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, { slot: "1", field: "format", value: "static" });
    const out = await call(tools.recordSlot, { slot: "1", field: "interaction", value: "none" });
    expect(JSON.stringify(out)).toContain("already recorded");
  });
});

async function mutateFixture(fields: Record<string, unknown>) {
  const { mutateStoryboard } =
    await import("../../skills/storyboard/scripts/storyboard.mjs");
  await mutateStoryboard(join(bases.storyDir, "STORYBOARD.md"), {
    slot: { id: "1", fields },
  });
}

describe("a hand field the model rewords", () => {
  // stress-v (Qwen3.5-9B, 2026-11-13): asked the limits question, the journalist answered, and the model recorded
  // its own longer version three times past the refusal until the step stopped.
  const answer = "Territorial emissions only: emissions embedded in traded goods and land-use change are not counted.";
  const reworded =
    "Data represents territorial emissions only; it excludes emissions embedded in traded goods and land-use change. Comparison is limited to fossil fuels and industry sectors as defined in the text, without any cement, aviation or shipping adjustment for the year reported.";

  it("should record the journalist's own words when the model rewords the answer to that field's question", async () => {
    dialogue.lastProposal = "Next question: **What does this data NOT let you conclude?**";
    dialogue.lastJournalist = answer;
    dialogue.history = [];
    await call(storyboardTools(bases, dialogue).recordHand, { field: "limits", value: reworded });
    expect(String(meta().limits)).toBe(answer);
  });

  it("should still refuse when the journalist was asked another question", async () => {
    dialogue.lastProposal = "Where should we position this graphic?";
    dialogue.lastJournalist = answer;
    dialogue.history = [];
    await expect(call(storyboardTools(bases, dialogue).recordHand, { field: "limits", value: reworded })).rejects.toThrow(
      /journalist's own words/,
    );
  });
});

describe("dates", () => {
  it("should refuse an as-of date the journalist never wrote", async () => {
    dialogue.lastJournalist =
      "Narodowy Fundusz Zdrowia, dane za 2025 r., as of 2026-08-21.";
    await expect(
      call(storyboardTools(bases, dialogue).recordHand, {
        field: "effectiveDate",
        value: "2025-01-01",
      }),
    ).rejects.toThrow(/date the journalist wrote/);
  });

  // Replay scan 2026-11-07: 22 refusals, 2 recovered — the example date sent the 12B to another invented one.
  it("should name the dates the journalist wrote when it refuses one", async () => {
    dialogue.lastJournalist =
      "Narodowy Fundusz Zdrowia, dane za 2025 r., as of 2026-08-21.";
    await expect(
      call(storyboardTools(bases, dialogue).recordHand, {
        field: "effectiveDate",
        value: "2025-01-01",
      }),
    ).rejects.toThrow(/the dates they wrote: "2026-08-21"/);
  });

  it("should send the model to ask when the journalist wrote no date", async () => {
    dialogue.lastJournalist =
      "Ember, Energy Institute – Statistical Review of World Energy (2025), via Our World in Data.";
    dialogue.history = [];
    await expect(
      call(storyboardTools(bases, dialogue).recordHand, {
        field: "effectiveDate",
        value: "2025-05-22",
      }),
    ).rejects.toThrow(/wrote no date: ask the journalist "What date is the data as of\?"/);
  });

  it("should record the as-of date the journalist wrote", async () => {
    dialogue.lastJournalist =
      "Narodowy Fundusz Zdrowia, dane za 2025 r., as of 2026-08-21.";
    await call(storyboardTools(bases, dialogue).recordHand, {
      field: "effectiveDate",
      value: "2026-08-21",
    });
    expect(String(meta().effectiveDate)).toBe("2026-08-21");
  });
});

// gx-connected-scatter (local 26B, 2026-11-07): asked "as of what date?", the journalist answered with a credit that
// carries only the year, "(2025)"; the refusal said they wrote no date, the model asked again, got the same answer,
// and the storyboard stalled on record_hand until the round cap.
describe("a year as the as-of date", () => {
  const CREDIT_Q = "Who does this data come from, how do you credit them, and as of what date?";
  const CREDIT_A = "Ember, Energy Institute – Statistical Review of World Energy (2025), via Our World in Data";

  it("should record the year the journalist wrote in answer to the credit question", async () => {
    dialogue.lastProposal = CREDIT_Q;
    dialogue.lastJournalist = CREDIT_A;
    dialogue.history = [];
    await call(storyboardTools(bases, dialogue).recordHand, { field: "effectiveDate", value: "2025" });
    expect(String(meta().effectiveDate)).toBe("2025");
  });

  it("should name that year when it refuses a day the journalist never wrote", async () => {
    dialogue.lastProposal = CREDIT_Q;
    dialogue.lastJournalist = CREDIT_A;
    dialogue.history = [];
    await expect(
      call(storyboardTools(bases, dialogue).recordHand, { field: "effectiveDate", value: "2025-05-22" }),
    ).rejects.toThrow(/only the year: record "2025"/);
  });

  it("should not take a year the journalist wrote in answer to another question", async () => {
    dialogue.lastProposal = "What does the reader compare it to?";
    dialogue.lastJournalist = "Every country since 1990.";
    dialogue.history = [];
    await expect(
      call(storyboardTools(bases, dialogue).recordHand, { field: "effectiveDate", value: "1990" }),
    ).rejects.toThrow(/wrote no date: ask the journalist "What date is the data as of\?"/);
  });
});

describe("dates in other formats", () => {
  it("should record as ISO a date the journalist wrote in another format", async () => {
    dialogue.lastJournalist =
      "Source: Destatis, table 46241-11, as of 7 July 2026.";
    await call(storyboardTools(bases, dialogue).recordHand, {
      field: "effectiveDate",
      value: "July 7, 2026",
    });
    expect(String(meta().effectiveDate)).toBe("2026-07-07");
  });
});

describe("answers recorded a turn late", () => {
  it("should accept the takeaway the journalist gave one exchange earlier", async () => {
    dialogue.history = [
      { proposal: "What should the reader keep?", answer: TAKEAWAY },
    ];
    dialogue.lastJournalist = "It is a comparison, about trips_millions.";
    await call(storyboardTools(bases, dialogue).recordTakeaway, {
      sentence: TAKEAWAY,
    });
    expect(meta().takeaway).toBe(TAKEAWAY);
  });
});

describe("takeaway is a reader's sentence", () => {
  it("should refuse the journalist's claim-shape answer recorded as the takeaway", async () => {
    dialogue.lastJournalist =
      "It is a comparison, about the column trips_millions: Lisboa against Porto, Lisboa greater.";
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, {
        sentence: dialogue.lastJournalist,
      }),
    ).rejects.toThrow(/names the data column trips_millions/);
  });
});

describe("takeaway is verbatim", () => {
  it("should refuse a paraphrase of the takeaway even when the journalist said yes to it", async () => {
    dialogue.lastProposal =
      "Shall I record: Lisboa's ridership is greater than Porto's?";
    dialogue.lastJournalist = "Yes.";
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, {
        sentence: "Lisboa's ridership is greater than Porto's",
      }),
    ).rejects.toThrow(/takeaway must be the journalist's own words/);
  });
});

describe("slot discipline", () => {
  it("should refuse a slot the run does not produce", async () => {
    dialogue.lastJournalist = "A map.";
    await expect(
      call(storyboardTools(bases, dialogue).recordSlot, {
        slot: "2",
        field: "medium",
        value: "map",
      }),
    ).rejects.toThrow(/produces slot\(s\) 1 only/);
  });

  it("should refuse a chosen treatment that was never among the candidates", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Bar and column", why: "ranks six" },
        { type: "Treemap", why: "part of a whole" },
      ],
    });
    dialogue.lastProposal = "Shall I go with a scatter plot?";
    dialogue.lastJournalist = "Yes.";
    await expect(
      call(tools.recordSlot, {
        slot: "1",
        field: "chosen",
        value: "Scatter plot",
      }),
    ).rejects.toThrow(
      /must be one of the candidates you showed: Bar and column, Treemap/,
    );
  });

  it("should record the catalogue's name for a treatment the model spelled its own way", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Bar Chart", why: "ranks six" },
        { type: "Treemap chart", why: "part of a whole" },
      ],
    });
    expect(meta().slots[0].candidates).toEqual(["Bar and column", "Treemap"]);
  });

  it("should refuse a candidate that is not a type of the catalogue", async () => {
    const tools = await withFormat();
    await expect(
      call(tools.showCandidates, {
        slot: "1",
        candidates: [
          { type: "Bar Chart", why: "a" },
          { type: "Galaxy plot", why: "b" },
        ],
      }),
    ).rejects.toThrow(/"Galaxy plot" is not a chart type/);
  });

  it("should complete a menu of one drawable candidate with a distinct idea", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [{ type: "Bar Chart", why: "a" }],
    });
    // One row per network: a dot strip's lanes would each hold one dot, so the distinct idea is the next one.
    expect(meta().slots[0].candidates).toEqual(["Bar and column", "Treemap"]);
  });

  it("should keep the dot strip as the distinct idea when categories repeat across rows", async () => {
    const { distinctAlternative } = await import("../src/tools/storyboard.ts");
    expect(distinctAlternative("Bar and column", { rowCount: 12, columns: [{ type: "text", distinct: 4 }] })).toBe("Dot strip");
  });

  // sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-10): record_slot chosen "Pie and donut" with no menu had no distinct
  // idea to pair it with, so the harness could not build the menu itself; Qwen never called show_candidates.
  it("should pair a part-to-whole type with a distinct idea", async () => {
    const { distinctAlternative } = await import("../src/tools/storyboard.ts");
    expect(distinctAlternative("Pie and donut", { rowCount: 227, columns: [{ type: "text", distinct: 227 }] })).toBeDefined();
  });

  it("should pair any chart type with a distinct idea", async () => {
    const { distinctAlternative } = await import("../src/tools/storyboard.ts");
    expect(distinctAlternative("Waterfall (bridge)", { rowCount: 8, columns: [{ type: "text", distinct: 8 }] })).toBe("Bar and column");
  });

  // Every chart type now has a distinct idea (2026-12-10): a one-candidate menu is completed, as bars always were.
  it("should complete a menu of one part-to-whole candidate with a distinct idea", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, { slot: "1", candidates: [{ type: "Treemap", why: "a" }] });
    expect(meta().slots[0].candidates).toEqual(["Treemap", "Pie and donut"]);
  });

  it("should replace a same-idea candidate by a distinct idea and say so", async () => {
    const tools = await withFormat();
    const r = await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Bar Chart", why: "a" },
        { type: "Lollipop", why: "b" },
      ],
    });
    expect([
      meta().slots[0].candidates,
      /Lollipop is the same idea/.test(r.content[0].text),
    ]).toEqual([["Bar and column", "Treemap"], true]);
  });

  it("should complete a menu that names one type twice with a distinct idea", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Treemap", why: "a" },
        { type: "Treemap", why: "b" },
      ],
    });
    expect(meta().slots[0].candidates).toEqual(["Treemap", "Pie and donut"]);
  });

  it("should accept the journalist's spelling of a candidate and record its format's interaction", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Bar Chart", why: "a" },
        { type: "Treemap", why: "b" },
      ],
    });
    dialogue.lastJournalist = "Bar and column.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "chosen",
      value: "Comparison (Bar Chart)",
    });
    expect([meta().slots[0].chosen, meta().slots[0].interaction]).toEqual([
      "Bar and column",
      "none",
    ]);
  });

  it("should fill the slot's proves with the confirmed takeaway", async () => {
    dialogue.lastJournalist = TAKEAWAY;
    const tools = storyboardTools(bases, dialogue);
    await call(tools.recordTakeaway, { sentence: TAKEAWAY });
    await withFormat(tools);
    expect(meta().slots[0].proves).toBe(TAKEAWAY);
  });
});

describe("what the local harness can draw", () => {
  // A 12B, told to re-offer the journalist's type, apologised for nine turns while they answered "Bar and column.".
  it("should record a type the journalist asked for that the menu lacked, putting it on the menu", async () => {
    const tools = await withFormat();
    await call(tools.showCandidates, {
      slot: "1",
      candidates: [
        { type: "Line", why: "a" },
        { type: "Treemap", why: "b" },
      ],
    });
    dialogue.lastJournalist = "Bar and column.";
    await call(tools.recordSlot, {
      slot: "1",
      field: "chosen",
      value: "Bar and column",
    });
    expect([meta().slots[0].chosen, meta().slots[0].candidates]).toEqual([
      "Bar and column",
      ["Line", "Treemap", "Bar and column"],
    ]);
  });

  // Every type has a kit in every format except the web slope, parked because its worked example fails verify-web.
  // Phase 2 gave every chart type a gesture kit in every format, so a slope in web is drawable now.
  it("should record a chosen type that only a gesture kit draws", async () => {
    const tools = await withFormat(undefined, "web");
    await mutateFixture({
      candidates: ["Bar and column", "Slope (slopegraph)"],
    });
    dialogue.lastJournalist = "Slope (slopegraph).";
    await expect(
      call(tools.recordSlot, {
        slot: "1",
        field: "chosen",
        value: "Slope (slopegraph)",
      }),
    ).resolves.toBeDefined();
  });
});

async function withFormat(
  tools = storyboardTools(bases, dialogue),
  format = "static",
) {
  dialogue.lastJournalist = "A chart.";
  await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
  dialogue.lastJournalist = `${format[0].toUpperCase()}${format.slice(1)}.`;
  await call(tools.recordSlot, { slot: "1", field: "format", value: format });
  return tools;
}

describe("gaps the harness fills", () => {
  it("should point a missing grounding at record_takeaway rather than ask the model for it", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    expect(
      gapsForModel([
        "grounding is missing — the takeaway was never grounded at G1",
      ])[0],
    ).toMatch(/record_takeaway computes it/);
  });

  // stress-x (Qwen3.5-9B, 2026-11-12): told only that the producer "was never chosen", it re-recorded credit
  // and placement for 24 turns and never asked the journalist.
  // stress-v (Qwen3.5-9B, 2026-11-13): "format is missing — gate 2b never closed" sent it calling a propose_formats tool
  // that does not exist and reading scripts until the 20-minute cap.
  it("should leave out the gaps another open record fills", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    const out = gapsForModel([
      "slot 1: interaction is missing — record_slot chosen records it from the journalist's choice",
      "slot 1: nothing chosen — gate 2 is not closed",
    ]);
    expect(out).toEqual([expect.stringMatching(/^slot 1: no treatment chosen — call show_candidates/)]);
  });

  // sealed2-fr-europe-lowest (the 12B on Osaurus, 2026-11-24): told only that "nobody confirmed which language", it
  // wrote "I will record the language as fr" and never called a tool; resumed, it read story files that do not exist.
  it("should point a missing language at the journalist's question and record_language", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    const [out] = gapsForModel([
      "language is missing — nobody confirmed which language this story's own delivery is written in (a code, `fr` or `de-CH`, chosen among NEWSROOM.md's `languages` against the article itself)",
    ]);
    expect(out).toMatch(/ask the journalist "In which language is this piece published\?".*record_language/);
  });

  // sealed2-fr-europe-lowest run 10 (Qwen3.5-9B on Osaurus, 2026-11-25): told only "placement is missing", it read the
  // article twice and asked credit next; placement was never recorded and the storyboard hit its 20-minute cap.
  it("should point a missing hand field at its question and record_hand", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    const [out] = gapsForModel(["placement is missing"]);
    expect(out).toMatch(/ask the journalist "Where should we position this graphic\?".*record_hand placement/);
  });

  it("should say to record a hand field the journalist just answered", async () => {
    dialogue.lastProposal = "Where should we position this graphic in the article? The positions are p1, p2, p3.";
    dialogue.lastJournalist = "The map goes under the paragraph that names Ukraine and Malta.";
    const out = await call(storyboardTools(bases, dialogue).recordHand, { field: "limits", value: "none" });
    expect(JSON.stringify(out)).toMatch(/placement is missing — the journalist just answered it.*record_hand placement/);
  });

  // sealed2-fr-europe-lowest run 12 (Qwen3.5-9B on Osaurus, 2026-11-25): the subject question shares "what", "this",
  // "data", "you" with the limits question, so the subject answer was put forward as the limits answer; limits was never
  // asked, and the comparison answer was recorded twice.
  it("should not take the answer to one hand question for the answer to another", async () => {
    dialogue.lastProposal = 'Let me ask the question directly: **"In this data, who is the subject of your piece?"** This harvests what the visual emphasizes — not necessarily the maximum value, but the element you want to highlight.';
    dialogue.lastJournalist = "Ukraine and Malta, the two lowest.";
    const out = await call(storyboardTools(bases, dialogue).recordHand, { field: "subject", value: "Ukraine and Malta, the two lowest." });
    expect(JSON.stringify(out)).not.toMatch(/limits is missing — the journalist just answered/);
  });

  it("should not say a hand field was answered when its question was not asked", async () => {
    dialogue.lastProposal = "What does this data NOT let you conclude?";
    dialogue.lastJournalist = "Nothing in particular.";
    const out = await call(storyboardTools(bases, dialogue).recordHand, { field: "limits", value: "none" });
    expect(JSON.stringify(out)).not.toMatch(/placement is missing — the journalist just answered/);
  });

  // stress-ad (Qwen3.5-9B, 2026-11-13): twelve turns of list_dir looking for the Datawrapper mapping the gate had already checked.
  it("should say the producer question needs nothing read first", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    const [out] = gapsForModel(["slot 1: custom or Datawrapper was never chosen — gate 2d"]);
    expect(out).toMatch(/already checked.*read nothing.*record_slot 1 producer/);
  });

  it("should name the question and the tool for each open slot field", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    const out = gapsForModel([
      "slot 1: format is missing — gate 2b never closed",
      "slot 1: size is missing — gate 2c never closed",
      "slot 1: no narrow intent was named — step 1 of references/chart-choice.md.",
      "slot 1: nothing chosen — gate 2 is not closed",
    ]);
    expect(out[0]).toMatch(/ask the journalist "Static, interactive web, video or scrollytelling\?".*record_slot 1 format/);
    expect(out[1]).toMatch(/Landscape, square or portrait\?.*record_slot 1 size/);
    // stress-ad (2026-11-13): the hint's "compare categories" was recorded against the answer "Comparison between categories." and refused 3x.
    expect(out[2]).toMatch(/ask the journalist "Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location\?".*record_slot 1 intent/);
    expect(out[3]).toMatch(/show_candidates.*record_slot 1 chosen/);
  });

  it("should name the question and the tool when no slot is open yet", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    expect(gapsForModel(["no slot: nothing would be produced"])[0]).toMatch(/ask the journalist.*chart, a map or an image.*record_slot 1 medium/i);
  });

  it("should name the question and the tool for a producer never chosen", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    expect(
      gapsForModel(["slot 1: custom or Datawrapper was never chosen after the treatment selection"])[0],
    ).toMatch(/ask the journalist.*custom or Datawrapper.*record_slot 1 producer/i);
  });
});

describe("a slot field recorded again", () => {
  // stress-v (Qwen3.5-9B, 2026-11-12): the journalist answered "Video." to the format question and the model recorded
  // medium chart a second time; the repeat was accepted and the format stayed open until the step stopped.
  it("should refuse a repeat and point at the open field the journalist's last answer fills", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    dialogue.lastJournalist = "Video.";
    await expect(call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" })).rejects.toThrow(
      /medium is already "chart".*"Video\.".*format/,
    );
  });

  // stress-p (Qwen3.5-9B, 2026-11-13): format and intent asked and re-recorded six times, the journalist repeating them.
  it("should say not to ask again and name the next field when the journalist repeated the recorded answer", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A chart.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" });
    await expect(call(tools.recordSlot, { slot: "1", field: "medium", value: "chart" })).rejects.toThrow(
      /already "chart" — do not ask it again\. Next: slot 1: /,
    );
  });
});

describe("the journalist's format", () => {
  // A 12B told the journalist Bar and column was not offered in scrollytelling and moved them to web on their "Yes.".
  it("should refuse moving the journalist off a format that draws the type they named", async () => {
    const tools = await withFormat(undefined, "scrolly");
    dialogue.history = [
      { proposal: "Which treatment?", answer: "Bar and column." },
      { proposal: "Which format?", answer: "Scrollytelling." },
    ];
    dialogue.lastProposal =
      "To make this possible, we must change the format to interactive web. Would you like to change the format to interactive web?";
    dialogue.lastJournalist = "Yes.";
    await expect(
      call(tools.recordSlot, { slot: "1", field: "format", value: "web" }),
    ).rejects.toThrow(/keep format scrolly and record chosen Bar and column/);
  });

  it("should record a format the journalist names themselves", async () => {
    const tools = await withFormat(undefined, "scrolly");
    dialogue.history = [
      { proposal: "Which treatment?", answer: "Bar and column." },
    ];
    dialogue.lastJournalist = "Web.";
    await call(tools.recordSlot, { slot: "1", field: "format", value: "web" });
    expect(meta().slots[0].format).toBe("web");
  });
});

// stress-v (Qwen3.5-9B, 2026-11-12): every slot field recorded, the tool said "Gate 2 can close" while the survey of other
// subjects was still open; the model told the journalist the storyboard was complete and the step ran out its 20 minutes.
describe("the status after the last field", () => {
  it("should name the survey of other subjects while SUBJECTS.md is missing", async () => {
    writeFileSync(join(bases.storyDir, "STORYBOARD.md"), `---
takeaway: "Lisboa carries more than half the trips."
grounding: supported
claimShape: none
subject: Lisboa
comparison: "the other networks"
limits: "Trips only"
placement: "After the opening paragraph"
credit: "INE"
effectiveDate: 2025-11-13
language: en
slots:
  - id: 1
    proves: "Lisboa carries more than half the trips."
    medium: chart
    format: static
    reachable: yes
    intent: "comparison between categories"
    candidates: ["Bar and column"]
    chosen: "Bar and column"
    interaction: none
    producer: custom
---
`);
    dialogue.lastJournalist = "Landscape.";
    const res = await call(storyboardTools(bases, dialogue).recordSlot, { slot: "1", field: "size", value: "landscape" });
    expect(JSON.stringify(res)).toMatch(/survey of other subjects.*record_subject/);
    // sealed2-fr-europe-lowest run 12 (Qwen3.5-9B on Osaurus, 2026-11-25): told to "propose ONE other angle … to the
    // journalist", it asked them four times and got four "No, thank you.".
    expect(JSON.stringify(res)).toMatch(/survey of other subjects is open — it is yours to record, not a question for the journalist: call record_subject/);
    // Then, told only "recorded 1 surveyed subject(s)", it asked the journalist the intent already recorded.
    const done = await call(storyboardTools(bases, dialogue).recordSubject, { id: "porto-share", learns: "Porto carries a fifth of the trips.", medium: "chart", format: "static" });
    expect(JSON.stringify(done)).toMatch(/recorded 1 surveyed subject\(s\) in SUBJECTS\.md\. Gate 2 can close: every field is recorded/);
  });
});

// The 2026-11-16 probes: a free pick among 20 intents scored 13–39 % on both students, the need inside the
// journalist's family 70–77 %, and the type step model ≈ code. The student now names the need; code ranks the types.
describe("candidates from the reader's need", () => {
  async function withIntent(intent = "Comparison between categories.") {
    const tools = await withFormat();
    dialogue.lastJournalist = intent;
    await call(tools.recordSlot, { slot: "1", field: "intent", value: intent });
    return tools;
  }

  it("should build the menu from the need's ranked table when the student names only the need", async () => {
    const tools = await withIntent();
    await call(tools.showCandidates, { slot: "1", need: "1" });
    // Lollipop, the table's rank 2, is the same idea as a bar (assertDistinctWays); rank 3 is the next distinct one.
    expect(meta().slots[0].candidates).toEqual(["Bar and column", "Pictogram (isotype)"]);
  });

  it("should give each candidate the table's own use-when as its reason", async () => {
    const tools = await withIntent();
    const out = await call(tools.showCandidates, { slot: "1", need: "1" });
    expect(out.content[0].text).toMatch(/clearest magnitude or rank comparison/);
  });

  it("should name the family's needs when the pick is not one of them", async () => {
    const tools = await withIntent();
    await expect(call(tools.showCandidates, { slot: "1", need: "9" })).rejects.toThrow(/need must be one of: 1\. rank or compare one value per category/);
  });

  it("should ask the student for the family when the journalist's answer does not name one", async () => {
    const tools = await withIntent("How it evolved since 2010.");
    await expect(call(tools.showCandidates, { slot: "1", need: "1" })).rejects.toThrow(/give family: .*2\. change over time.*0 if/);
  });

  // X (Qwen, sealed3 china-india and france-etats-unis, 2026-11-27): the journalist said "Yes." to a proposal naming a
  // shown candidate; the student recorded it with the menu line around it, or as the catalogue spells it, and the
  // refusal said only "record their own words" — "Yes." — a value that never works.
  it("should record the shown candidate a yes accepted, whatever the student wrote around it", async () => {
    const tools = await withIntent();
    await call(tools.showCandidates, { slot: "1", need: "1" });
    dialogue.lastProposal = "I recommend **Bar and column (static)**: it compares the two values most precisely. Shall we go with it?";
    dialogue.lastJournalist = "Yes.";
    await call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column (static) — One value per category, encoded as the LENGTH of a rectangle from a shared baseline." });
    expect(meta().slots[0].chosen).toBe("Bar and column");
  });

  // sealed5-br-northeast-top rerun 2 (Gemma 12B, 2026-11-30): "Yes." to "Bar and column", recorded as the FORMAT; the
  // refusal asked the format again, the journalist's pick was lost and the step stopped on six refusals.
  it("should record as chosen a shown candidate the journalist accepted, when the student files it as the format", async () => {
    const tools = await withIntent();
    await call(tools.showCandidates, { slot: "1", need: "1" });
    dialogue.lastProposal = "I recommend **Bar and column**. Would you like to go with the **Bar and column** format?";
    dialogue.lastJournalist = "Yes.";
    await call(tools.recordSlot, { slot: "1", field: "format", value: "Bar and column" });
    expect(meta().slots[0].chosen).toBe("Bar and column");
  });

  it("should name the candidate a yes accepted when the student records another", async () => {
    const tools = await withIntent();
    await call(tools.showCandidates, { slot: "1", need: "1" });
    dialogue.lastProposal = "Shall we go with a pictogram?";
    dialogue.lastJournalist = "Yes.";
    await expect(call(tools.recordSlot, { slot: "1", field: "chosen", value: "Bar and column" })).rejects.toThrow(/record_slot 1 chosen Pictogram \(isotype\)/);
  });

  // sealed5-us-nevada-spike (Qwen3.5-9B, 2026-11-30): the recorded intent was a need's own words ("show before and
  // after"); the student guessed family 4, then 3, then 5, each with need 1, and got connected scatter, histogram, pie —
  // never the slope it named — until the storyboard's 20 minutes ran out. Code reads the need the intent names.
  it("should read the need the recorded intent names over the student's guessed family", async () => {
    const tools = await withIntent("show before and after");
    await call(tools.showCandidates, { slot: "1", family: "4", need: "1" });
    expect(meta().slots[0].candidates[0]).toBe("Slope (slopegraph)");
  });

  it("should read a need's exact title as the intent over the student's guessed family", async () => {
    const tools = await withIntent("show a measured trend over time");
    await call(tools.showCandidates, { slot: "1", family: "3", need: "1" });
    expect(meta().slots[0].candidates[0]).toBe("Line");
  });

  it("should answer a family with that family's numbered needs", async () => {
    const tools = await withIntent("How it evolved since 2010.");
    const out = await call(tools.showCandidates, { slot: "1", family: "2" });
    expect(out.content[0].text).toMatch(/need = .*2\. compare before and after/);
  });

  it("should say with the family's needs that the need is the student's to give", async () => {
    const tools = await withIntent("How it evolved since 2010.");
    const out = await call(tools.showCandidates, { slot: "1", family: "2" });
    expect(out.content[0].text).toMatch(/yours to give.*do not ask the journalist/);
  });

  it("should build the menu from the need inside the family the student read", async () => {
    const tools = await withIntent("How it evolved since 2010.");
    await call(tools.showCandidates, { slot: "1", family: "2" });
    await call(tools.showCandidates, { slot: "1", need: "1" });
    expect(meta().slots[0].candidates[0]).toBe("Line");
  });

  it("should send the question back to the journalist when the student reads no family", async () => {
    const tools = await withIntent("Lisboa.");
    await expect(call(tools.showCandidates, { slot: "1", family: "0" })).rejects.toThrow(/ask the journalist/);
  });

  // Deadlock S (three runs, both students): the student read 0 for "Comparison between places.", was told to
  // record_slot intent again, and record_slot refused the same words as already recorded, until the step stopped.
  it("should not send the student back to record an intent that is already recorded", async () => {
    const tools = await withIntent("Comparison between places.");
    const err = await call(tools.showCandidates, { slot: "1", family: "0" }).catch((e: Error) => e.message);
    expect(err).not.toMatch(/record_slot 1 intent/);
  });

  it("should ask for the closest family once the journalist has answered the family question", async () => {
    const tools = await withIntent("Comparison between places.");
    await call(tools.showCandidates, { slot: "1", family: "0" }).catch(() => {});
    dialogue.lastJournalist = "Comparison between places.";
    await expect(call(tools.showCandidates, { slot: "1", family: "0" })).rejects.toThrow(/closest.*1\. comparison between categories.*0 is no longer/);
  });

  // sealed6-pl-mix-change run 5 (12B, 2026-12-02): the journalist had just answered the families question in Polish;
  // the first miss asked them the same question again, and the step stopped with no record.
  it("should ask for the closest family at once when the intent answered the families question", async () => {
    const tools = await withFormat();
    dialogue.lastProposal =
      "Comparison between categories, change over time, distribution, relationship between measures, part-to-whole, sequence or flow, or location?";
    dialogue.lastJournalist = "Sekwencja zmian: jak z jednej sumy dochodzi się do drugiej.";
    await call(tools.recordSlot, { slot: "1", field: "intent", value: dialogue.lastJournalist });
    await expect(call(tools.showCandidates, { slot: "1", family: "0" })).rejects.toThrow(/closest.*0 is no longer/);
  });

  // sealed6-pl-mix-change run 5 (12B, 2026-12-02): "…-z-węgla-vs-słońca" was refused as no id six times.
  it("should record a surveyed angle named in Polish under an ASCII id", async () => {
    const tools = await withFormat();
    await call(tools.recordSubject, { id: "produkcja-z-węgla-vs-słońca", learns: "The reader would learn how solar output grew while coal output fell over the decade.", medium: "chart", format: "static" });
    expect(readFileSync(join(bases.storyDir, "SUBJECTS.md"), "utf8")).toContain("produkcja-z-wegla-vs-slonca");
  });

  // sealed6-pl-mix-change run 6 (12B, 2026-12-02): a need written as a sentence was refused, the student invented its
  // own menu, and the step stopped. Of "sequence or flow", only one need draws data without a route: code takes it.
  it("should take the one need the data can draw when the student's need reads none", async () => {
    const tools = await withIntent("Sequence or flow.");
    await call(tools.showCandidates, { slot: "1", family: "6", need: "how the components changed over the decade" });
    expect(meta().slots[0].candidates[0]).toBe("Waterfall (bridge)");
  });

  it("should read the family from the journalist's new answer when it names one", async () => {
    const tools = await withIntent("Comparison between places.");
    await call(tools.showCandidates, { slot: "1", family: "0" }).catch(() => {});
    dialogue.lastJournalist = "Location.";
    const out = await call(tools.showCandidates, { slot: "1", family: "0" });
    expect(out.content[0].text).toMatch(/family location/);
  });

  it("should keep the family read earlier when a later pick reads none", async () => {
    const tools = await withIntent("Comparison between places.");
    await call(tools.showCandidates, { slot: "1", family: "1" });
    await call(tools.showCandidates, { slot: "1", family: "0", need: "1" });
    expect(meta().slots[0].candidates).toEqual(["Bar and column", "Pictogram (isotype)"]);
  });

  it("should forget the student's family when the journalist gives a new intent", async () => {
    const tools = await withIntent("How it evolved since 2010.");
    await call(tools.showCandidates, { slot: "1", family: "2" });
    dialogue.lastJournalist = "The share of each source.";
    await call(tools.recordSlot, { slot: "1", field: "intent", value: "The share of each source." });
    await expect(call(tools.showCandidates, { slot: "1", need: "1" })).rejects.toThrow(/give family/);
  });

  it("should point the open gap at the family when the intent does not name one", async () => {
    const { withNeedMenu, gapsForModel } = await import("../src/tools/storyboard.ts");
    const [gap] = gapsForModel(["slot 1: nothing chosen yet"]);
    expect(withNeedMenu(gap, [{ id: 1, intent: "How it evolved since 2010.", medium: "chart" }])).toMatch(/show_candidates with family = .*6\. sequence or flow/);
  });

  it("should list the family's needs in the open gap once the intent is recorded", async () => {
    const { withNeedMenu, gapsForModel } = await import("../src/tools/storyboard.ts");
    const [gap] = gapsForModel(["slot 1: nothing chosen yet"]);
    expect(withNeedMenu(gap, [{ id: 1, intent: "Change over time.", medium: "chart" }])).toMatch(/show_candidates with need = .*2\. compare before and after/);
  });

  // stress-t on Qwen (2026-11-20): intent recorded, the student skipped need and named its own two types.
  it("should ask for the need when the student names types the journalist never named", async () => {
    const tools = await withIntent();
    await expect(
      call(tools.showCandidates, { slot: "1", candidates: [{ type: "bar", why: "a" }, { type: "pictogram", why: "b" }] }),
    ).rejects.toThrow(/give need: .*1\. rank or compare one value per category/);
  });

  // sealed2-fr-europe-lowest run 10 (Qwen3.5-9B on Osaurus, 2026-11-25): told "give need", it put the need menu to the
  // journalist, who answered with the takeaway, then "I don't know." — two turns of a 20-minute cap.
  it("should say the need is the student's to give, not the journalist's", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A map.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "map" });
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, { slot: "1", field: "format", value: "static" });
    dialogue.lastJournalist = "Comparison between places.";
    await call(tools.recordSlot, { slot: "1", field: "intent", value: "Comparison between places" });
    await expect(call(tools.showCandidates, { slot: "1" })).rejects.toThrow(/yours to give.*do not ask the journalist/);
  });

  it("should say in the open gap that the need is the student's to give", async () => {
    const { withNeedMenu } = await import("../src/tools/storyboard.ts");
    const gap = "slot 1: no treatment chosen — call show_candidates, show its menu as it returns, then record_slot 1 chosen with the journalist's pick";
    expect(withNeedMenu(gap, [{ id: 1, intent: "Change over time.", medium: "chart" }])).toMatch(/yours to give.*do not ask the journalist/);
  });

  // stress-t on Qwen (2026-11-20, after ab13cef17): a map slot, two map types the journalist never named.
  it("should ask a map slot for the need when the student names its own map types", async () => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = "A map.";
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "map" });
    dialogue.lastJournalist = "Static.";
    await call(tools.recordSlot, { slot: "1", field: "format", value: "static" });
    dialogue.lastJournalist = "Comparison between places.";
    await call(tools.recordSlot, { slot: "1", field: "intent", value: "Comparison between places" });
    await expect(
      call(tools.showCandidates, { slot: "1", candidates: [{ type: "choropleth", why: "a" }, { type: "proportional-symbol", why: "b" }] }),
    ).rejects.toThrow(/give need: .*2\. compare named regions/);
  });

  it("should keep a type the journalist named on the free path", async () => {
    const tools = await withIntent();
    dialogue.lastJournalist = "I'd like a lollipop chart, please.";
    await call(tools.showCandidates, { slot: "1", candidates: [{ type: "lollipop", why: "a" }, { type: "pictogram", why: "b" }] });
    expect(meta().slots[0].candidates[0]).toBe("Lollipop");
  });

  it("should ask for the need, with the family's needs, when show_candidates gets neither need nor types", async () => {
    const tools = await withIntent();
    await expect(call(tools.showCandidates, { slot: "1" })).rejects.toThrow(/give need: .*1\. rank or compare one value per category/);
  });

  // sealed2-wp-europe-map (12B, Osaurus, 2026-11-25): show_candidates before any intent was told to show two types; the
  // model wrote its own menu, record_slot chosen refused it, and the storyboard ran out its 20 minutes.
  it("should ask the intent question when show_candidates comes before any intent", async () => {
    const tools = await withFormat();
    await expect(call(tools.showCandidates, { slot: "1" })).rejects.toThrow(/no intent is recorded: ask the journalist "Comparison between categories/);
  });

  it("should ask the journalist the seven families when the intent is missing", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    expect(gapsForModel(["slot 1: no narrow intent was named"])[0]).toMatch(/relationship between measures, part-to-whole, sequence or flow, or location\?/);
  });
});

describe("a map medium for places no local map draws", () => {
  // sealed-itu-online-extremes, Qwen3.5-9B (2026-11-24): a map was recorded for places no kit drew, and the craft stage
  // spent 70 minutes on them. Since 2026-11-28 the kits carry the world's countries; a territory with no shape of its
  // own (Tokelau, Mayotte) is still off them.
  const world = async (takeaway: string) => {
    writeFileSync(
      join(bases.storyDir, "source", "data.csv"),
      "entity,code,year,share\nBurundi,BDI,2024,8.6\nBahrain,BHR,2024,100\nFrance,FRA,2024,87\nGermany,DEU,2024,93\nTokelau,TKL,2024,40\nMayotte,MYT,2024,60\n",
    );
    dialogue.lastJournalist = takeaway;
    await call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: takeaway });
  };

  it("should record a chart and name the places the maps do not carry", async () => {
    await world("In 2024 the share online ranged from 40 per cent in Tokelau to 60 per cent in Mayotte.");
    dialogue.lastJournalist = "A map.";
    const out = await call(storyboardTools(bases, dialogue).recordSlot, { slot: "1", field: "medium", value: "map" });
    expect([meta().slots[0].medium, out.content[0].text]).toEqual(["chart", expect.stringMatching(/Tokelau, Mayotte have none.*recorded medium chart instead.*tell the journalist/)]);
  });

  it("should record the map for countries outside Europe", async () => {
    await world("In 2024 the share online ranged from 8.6 per cent in Burundi to 100 per cent in Bahrain.");
    dialogue.lastJournalist = "A map.";
    await call(storyboardTools(bases, dialogue).recordSlot, { slot: "1", field: "medium", value: "map" });
    expect(meta().slots[0].medium).toBe("map");
  });

  // The audit of 2026-11-27 (AN): "a border between two shades can be a border between two definitions" was printed
  // on the bar chart that replaced the map.
  it("should ask the journalist to restate limits written for the map", async () => {
    await world("In 2024 the share online ranged from 40 per cent in Tokelau to 60 per cent in Mayotte.");
    const { mutateStoryboard } = await import("../../skills/storyboard/scripts/storyboard.mjs");
    await mutateStoryboard(join(bases.storyDir, "STORYBOARD.md"), { topLevel: { limits: "A border between two shades can be a border between two definitions." } });
    dialogue.lastJournalist = "A map.";
    const out = await call(storyboardTools(bases, dialogue).recordSlot, { slot: "1", field: "medium", value: "map" });
    expect(out.content[0].text).toMatch(/limits speak of the map.*ask how that limit reads on a chart/);
  });

  it("should record the map when every place the takeaway names is on the maps", async () => {
    await world("In 2024 Germany stood at 93 per cent, France at 87.");
    dialogue.lastJournalist = "A map.";
    await call(storyboardTools(bases, dialogue).recordSlot, { slot: "1", field: "medium", value: "map" });
    expect(meta().slots[0].medium).toBe("map");
  });
});

// sealed2-fr-europe-lowest, 12B on Osaurus (2026-11-24): the journalist answered "Static." to a medium question that
// listed formats, record_slot took medium = "static", and every format after it was refused as "not a medium this
// toolchain produces" — the model told the journalist static was impossible, eleven times.
describe("record_slot medium that is not a medium", () => {
  it("should refuse a format word as a medium and name the field it belongs to", async () => {
    const tools = storyboardTools(bases, { lastJournalist: "Static.", lastProposal: "" } as never);
    await expect(call(tools.recordSlot, { slot: "1", field: "medium", value: "static" })).rejects.toThrow(
      /"static" is a format, not a medium.*field "format"/,
    );
  });
  it("should refuse any other word and list the media", async () => {
    const tools = storyboardTools(bases, { lastJournalist: "An infographic.", lastProposal: "" } as never);
    await expect(call(tools.recordSlot, { slot: "1", field: "medium", value: "infographic" })).rejects.toThrow(
      /chart, map or image/,
    );
  });
});

describe("record_slot medium in the journalist's words", () => {
  it("should record the medium a sentence names", async () => {
    const tools = storyboardTools(bases, { lastJournalist: "A map.", lastProposal: "" } as never);
    await call(tools.recordSlot, { slot: "1", field: "medium", value: "A map." });
    expect(meta().slots[0].medium).toBe("map");
  });
});

// sealed2-fr-korea-lowest (12B, Osaurus, 2026-11-24): size was recorded as "Landscape", which the gate does not
// export; the model then recorded "landscape" and was told it was already recorded — three times, and the step stopped.
describe("a size recorded in the journalist's casing", () => {
  it("should store the size the toolchain exports", async () => {
    const tools = await withFormat(undefined, "video");
    dialogue.lastJournalist = "Landscape.";
    await call(tools.recordSlot, { slot: "1", field: "size", value: "Landscape" });
    expect(meta().slots[0].size).toBe("landscape");
  });
  it("should replace a stored size the toolchain does not export when the model records its exported spelling", async () => {
    const tools = await withFormat(undefined, "video");
    const { mutateStoryboard } = await import("../../skills/storyboard/scripts/storyboard.mjs");
    await mutateStoryboard(join(bases.storyDir, "STORYBOARD.md"), { slot: { id: "1", fields: { size: "Landscape" } } });
    dialogue.lastJournalist = "Landscape.";
    await call(tools.recordSlot, { slot: "1", field: "size", value: "landscape" });
    expect(meta().slots[0].size).toBe("landscape");
  });
});

describe("the format question names who decides reach", () => {
  // sealed2-fr-korea-lowest run g (12B, Osaurus, 2026-11-24): with no propose_formats tool, the 12B told the journalist
  // twice that a chart cannot be a video, which is false, and recorded nothing until the harness stepped in.
  it("should tell the model that the record tool, not it, says whether a format can be drawn", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    expect(gapsForModel(["slot 1: format is missing — gate 2b never closed"])[0]).toMatch(
      /never tell the journalist a format is unavailable.*record_slot/i,
    );
  });
});

describe("a takeaway the desk rewrote", () => {
  // sealed2-fr-europe-lowest run 8 (Qwen on Osaurus, 2026-11-25): asked to correct a contradicted takeaway, the desk
  // recorded its own sentence — a new numeral, a clause the journalist never wrote — with an override reason the
  // journalist never gave, and G1 closed on it. The rows here are stress-p's, not the sealed story's.
  beforeEach(() => {
    dialogue.history = [{ proposal: "What should the reader keep?", answer: TAKEAWAY }];
    dialogue.lastProposal = "The data contradicts your sentence. Correct it, or give an override reason?";
    dialogue.lastJournalist = "Correct the sentence: keep what the data supports and drop what it refutes.";
  });
  it("should refuse a numeral the journalist never wrote", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: TAKEAWAY.replace("214", "214.3") }),
    ).rejects.toThrow(/214\.3/);
  });
  it("should refuse a clause the journalist never wrote", async () => {
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, {
        sentence: TAKEAWAY.replace(/\.$/, ", though the smaller networks grew faster."),
      }),
    ).rejects.toThrow(/journalist's words exactly/);
  });
  // Run 9 (Qwen, 2026-11-25): with the journalist's own corrected sentence, the desk kept adding a reason of its own,
  // and a refusal of the whole call ran the storyboard into its cap. An override nobody gave is not used.
  it("should record the journalist's sentence without an override reason they never gave", async () => {
    await call(storyboardTools(bases, dialogue).recordTakeaway, {
      sentence: TAKEAWAY,
      override: "The data shows Lisboa carries more than half, so the claim stands.",
    });
    expect(meta().grounding).not.toMatch(/overridden/);
  });
  it("should still refuse a contradicted sentence whose override reason the journalist never gave", async () => {
    const wrong = "In 2025 Porto had the most trips, 96 million.";
    dialogue.history = [{ proposal: "What should the reader keep?", answer: wrong }];
    await expect(
      call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: wrong, override: "Readers care about regional growth regardless." }),
    ).rejects.toThrow(/contradicted[\s\S]*not the journalist's own words/);
  });
  it("should record the journalist's own corrected sentence", async () => {
    const corrected = "Lisboa alone carries 214 of the 394 million trips these six Portuguese city networks recorded in 2025.";
    dialogue.lastJournalist = `My corrected takeaway is: ${corrected}`;
    await call(storyboardTools(bases, dialogue).recordTakeaway, { sentence: corrected });
    expect(meta().takeaway).toBe(corrected);
  });
});

// sealed2-fr-europe-lowest run 12 (Qwen3.5-9B on Osaurus, 2026-11-25): the takeaway gave two countries' fertility rates,
// the student gave need 1 (locate places), and the menu offered Locator and Proportional symbol; the journalist's pick,
// circles sized by a rate, is what the need table says to remove when "the data is a rate attached to an area".
describe("map candidates for a rate", () => {
  function mapStory(takeaway: string, column = "fertility_rate", intent = "Comparison between places", coords = false) {
    const source = join(bases.storyDir, "source");
    writeFileSync(
      join(source, "profile.json"),
      JSON.stringify({
        rowCount: 4,
        columns: [
          { name: "entity", type: "text", missing: 0, distinct: 4 },
          { name: "code", type: "text", missing: 0, distinct: 4 },
          { name: column, type: "number", missing: 0, distinct: 4, min: 0.98, max: 1.8 },
          ...(coords ? [{ name: "lat", type: "number", missing: 0, distinct: 4 }, { name: "lon", type: "number", missing: 0, distinct: 4 }] : []),
        ],
      }),
    );
    writeFileSync(
      join(bases.storyDir, "STORYBOARD.md"),
      `---
takeaway: "${takeaway}"
slots:
  - id: 1
    medium: map
    format: static
    reachable: yes
    intent: "${intent}"
---
`,
    );
    return storyboardTools(bases, dialogue);
  }
  const rate = "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.";

  it("should refuse to locate places when the takeaway states their values, naming the need that compares them", async () => {
    await expect(call(mapStory(rate).showCandidates, { slot: "1", need: "1" })).rejects.toThrow(
      /takeaway states values[^]*need: 2 \(compare named regions\)/,
    );
  });

  it("should still locate places when the takeaway states no value", async () => {
    await call(mapStory("The five sites of the 2023 floods lie along one river.", "sites", "Comparison between places", true).showCandidates, { slot: "1", need: "1" });
    expect(meta().slots[0].candidates[0]).toBe("Locator");
  });

  // sealed5-br-states-map (12B, 2026-11-29): the student gave need as a sentence, "The geographic distribution of
  // illiteracy rates across Brazilian states.", its word "geographic" read as need 4, and the menu offered Flow map and
  // Locator for a table of states and rates; the beat then had no coordinates to draw and failed three times.
  it("should refuse a geographic journey when the data holds no route, naming the need that compares regions", async () => {
    await expect(call(mapStory(rate).showCandidates, { slot: "1", need: "4" })).rejects.toThrow(
      /no route[^]*need: 2 \(compare named regions\)/,
    );
  });

  it("should refuse a sentence that reads as a journey when the data holds no route", async () => {
    const sentence = "The geographic distribution of fertility rates across European countries.";
    await expect(call(mapStory(rate).showCandidates, { slot: "1", need: sentence })).rejects.toThrow(/no route/);
  });

  it("should still offer a journey when the data carries origin and destination", async () => {
    await call(mapStory("The 2025 voyage left Lisbon and reached Recife after 21 days.", "origin").showCandidates, { slot: "1", need: "4" });
    expect(meta().slots[0].candidates[0]).toBe("Flow map (route — and origin-destination)");
  });

  // sealed6-syria-refugees-flow (12B, 2026-12-06): one row per host country, the origin (Syria) left to the takeaway,
  // and the journalist's intent "Movement from one place to many." The journey need was refused for want of an origin
  // column, and the flow-map kit (a fan out of ONE origin) never reached the menu: a hex grid was drawn instead.
  it("should offer a journey when the journalist's intent names movement from one place", async () => {
    const fan = "In 2025 UNHCR counted 4.87 million Syrian refugees abroad; Türkiye hosted 2.35 million of them.";
    await call(mapStory(fan, "refugees", "Movement from one place to many.").showCandidates, { slot: "1", need: "4" });
    expect(meta().slots[0].candidates[0]).toBe("Flow map (route — and origin-destination)");
  });
  // Run 2 (2026-12-06): the journey now on the menu, the student still gave need 3 (spatial concentration) for
  // "Movement from one place to many.", and a hex grid was drawn again. The journalist's words name the need: code takes it.
  it("should take the journey need when the journalist's intent names movement, whatever need the student gives", async () => {
    const fan = "In 2025 UNHCR counted 4.87 million Syrian refugees abroad; Türkiye hosted 2.35 million of them.";
    await call(mapStory(fan, "refugees", "Movement from one place to many.").showCandidates, { slot: "1", need: "3" });
    expect(meta().slots[0].candidates[0]).toBe("Flow map (route — and origin-destination)");
  });
  // Run 3 (2026-12-06): the menu offered Flow map and Locator; the locator, picked, needs lon and lat for every site,
  // and a table of host countries holds none: every site drawn at (0, 0), refused three times.
  it("should leave the locator off the menu when the data holds no coordinates", async () => {
    const fan = "In 2025 UNHCR counted 4.87 million Syrian refugees abroad; Türkiye hosted 2.35 million of them.";
    await call(mapStory(fan, "refugees", "Movement from one place to many.").showCandidates, { slot: "1", need: "4" });
    expect(meta().slots[0].candidates).not.toContain("Locator");
  });
  it("should read movement in the journalist's own language", async () => {
    const fan = "En 2025, le HCR comptait 4,87 millions de réfugiés syriens à l'étranger.";
    await call(mapStory(fan, "refugees", "Un mouvement d'un pays vers plusieurs.").showCandidates, { slot: "1", need: "4" });
    expect(meta().slots[0].candidates[0]).toBe("Flow map (route — and origin-destination)");
  });

  it("should leave out of the menu a type the need table removes for a rate", async () => {
    await call(mapStory(rate).showCandidates, { slot: "1", need: "2" });
    expect(meta().slots[0].candidates).not.toContain("Proportional symbol (symbol / bubble map)");
  });

  it("should read a rate from the takeaway's words when the column's name says nothing", async () => {
    await call(mapStory("In 2023 Ukraine had 0.98 children per woman, Malta 1.10.", "births").showCandidates, { slot: "1", need: "2" });
    expect(meta().slots[0].candidates).not.toContain("Proportional symbol (symbol / bubble map)");
  });

  it("should read a rate from the column's name when the takeaway says nothing", async () => {
    await call(mapStory("In 2023 Ukraine stood at 0.98, Malta at 1.10.").showCandidates, { slot: "1", need: "2" });
    expect(meta().slots[0].candidates).not.toContain("Proportional symbol (symbol / bubble map)");
  });

  it("should keep proportional symbols for a count", async () => {
    await call(mapStory("Lisbon carried 231 million trips in 2023, Porto 96 million.", "trips").showCandidates, { slot: "1", need: "2" });
    expect(meta().slots[0].candidates).toContain("Proportional symbol (symbol / bubble map)");
  });
});

// gx-connected-scatter-full (12B on Osaurus, 2026-11-07) and real-gwis-wildfire-counts (12B, five runs): the credit
// answer carried the as-of date, the model never recorded effectiveDate, and the storyboard ran out its cap on that
// one gap, which named no question and no tool.
describe("the as-of date the credit answer carries", () => {
  const CREDIT_Q = "Who does this data come from, how do you credit them, and as of what date?";

  it("should record the one date the credit answer wrote as the as-of date", async () => {
    dialogue.lastProposal = CREDIT_Q;
    dialogue.lastJournalist = "Global Wildfire Information System, burned-area counts; last updated 27 July 2026.";
    await call(storyboardTools(bases, dialogue).recordHand, { field: "credit", value: dialogue.lastJournalist });
    expect(String(meta().effectiveDate)).toBe("2026-07-27");
  });

  it("should record the one year a credit answer wrote when it gave no day", async () => {
    dialogue.lastProposal = CREDIT_Q;
    dialogue.lastJournalist = "Ember, Energy Institute – Statistical Review of World Energy (2025), via Our World in Data";
    await call(storyboardTools(bases, dialogue).recordHand, { field: "credit", value: dialogue.lastJournalist });
    expect(String(meta().effectiveDate)).toBe("2025");
  });

  // sealed4-el-bangladesh-nigeria (both students, 2026-11-29): a French credit wrote its compilation year "(2026)" and
  // "mis à jour le 27 juillet 2026"; only English months were read, so the year became the as-of: "données de 2026".
  it("should record the day a credit answer wrote in French over the year it cites", async () => {
    dialogue.lastProposal = CREDIT_Q;
    dialogue.lastJournalist = "Office fédéral de la statistique, relevé annuel (2025) ; mis à jour le 3 février 2026.";
    await call(storyboardTools(bases, dialogue).recordHand, { field: "credit", value: dialogue.lastJournalist });
    expect(String(meta().effectiveDate)).toBe("2026-02-03");
  });

  it("should leave the as-of date open when the credit answer wrote two dates", async () => {
    dialogue.lastProposal = CREDIT_Q;
    dialogue.lastJournalist = "Destatis, published 2 June 2026, revised 7 July 2026.";
    await call(storyboardTools(bases, dialogue).recordHand, { field: "credit", value: dialogue.lastJournalist });
    expect(meta().effectiveDate).toBeUndefined();
  });

  it("should tell the model what to ask and what to call when the as-of date is missing", async () => {
    const { gapsForModel } = await import("../src/tools/storyboard.ts");
    expect(gapsForModel(["effectiveDate is missing"])[0]).toMatch(
      /ask the journalist "What date is the data as of\?", end your turn, then record_hand effectiveDate/,
    );
  });
});
