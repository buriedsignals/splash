import { describe, expect, it } from "bun:test";
import { converse } from "../src/conversation.ts";
import { closingGapText } from "../src/driver.ts";

// sealed5-br-states-map and sealed5-us-states-map (Qwen3.5-9B, Osaurus, 2026-11-30): the model never asked the format
// offer, recorded the subject offer, and the harness said only "the closing offers are not both answered" then "record
// the journalist's last answer" — the subject, already recorded — twelve turns in a row until the record bound.
describe("closingGapText", () => {
  it("should name the format offer when only the subject is answered", () => {
    expect(closingGapText({ answer: "pending", subjects: "Alagoas" })).toMatch(/format offer[^]*subject offer is recorded/);
  });
  it("should name the subject offer when only the format is answered", () => {
    expect(closingGapText({ answer: "declined", subjects: "pending" })).toMatch(/^Still unanswered: the subject offer/);
  });
  it("should tell the model to ask the journalist and end its turn", () => {
    expect(closingGapText({ answer: "pending", subjects: "Alagoas" })).toMatch(/Ask the journalist[^]*end your turn/);
  });
});

describe("converse when the gap is a question for the journalist", () => {
  it("should not tell the model to record the journalist's last answer again", async () => {
    const prompts: string[] = [];
    const session = {
      subscribe: () => () => {},
      prompt: async (text: string) => void prompts.push(text),
      getLastAssistantText: () => "I've recorded your subject choice. Both closing offers are now answered. The story is closed.",
      abort: async () => {},
    };
    await converse({
      session: session as never,
      first: "Run the DELIVERY phase.",
      journalist: { answer: async () => "Alagoas and Piauí." },
      dialogue: { lastJournalist: "Alagoas and Piauí.", lastProposal: "" },
      conversational: true,
      done: async () => false,
      gaps: async () => closingGapText({ answer: "pending", subjects: "Alagoas and Piauí." }),
      limits: { rounds: 4 },
      log: [],
    });
    expect(prompts.slice(1).some((p) => p.includes("Record the journalist's last answer"))).toBe(false);
  });
});
