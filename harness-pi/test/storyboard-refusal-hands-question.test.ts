import { describe, expect, it } from "bun:test";
import { assertJournalistOwns } from "../src/tools/storyboard.ts";

// sealed2-wp-half-seats (Qwen3.5-9B on Osaurus, 2026-11-26): record_hand subject was refused three times with
// "ask them only this … (\"Shall I record subject: …?\")", a phrasing the conversation's hand-over never caught, so the
// storyboard ended on "same failure 3x" instead of the harness putting the question to the journalist itself.
const HANDED = /ask the journalist "([^"]+)"/;
const refusal = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    return String((e as Error).message);
  }
  return "";
};

describe("a record_hand refusal hands its question over", () => {
  it("should hand over the proposal the journalist did not answer", () => {
    const text = refusal(() =>
      assertJournalistOwns("subject", "women's parliamentary representation", {
        lastJournalist: "",
        lastProposal: "Shall I record subject: women's parliamentary representation?",
      }),
    );
    expect(text.match(HANDED)?.[1]).toBe("Shall I record subject: women's parliamentary representation?");
  });

  it("should hand over the field's own question when nothing was proposed", () => {
    const text = refusal(() =>
      assertJournalistOwns("subject", "The transport networks of six cities", { lastJournalist: "Unattributed, as of 2026-08-21.", lastProposal: "" }),
    );
    expect(text.match(HANDED)?.[1]).toMatch(/subject/i);
  });
});
