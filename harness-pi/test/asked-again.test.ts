import { describe, expect, it } from "bun:test";
import { askedAgain } from "../src/tools/storyboard.ts";

// sealed2-fr-korea-lowest rerun l (12B, Osaurus, 2026-11-25): the storyboard resumed after its 20-minute cap with
// "Already recorded, do not ask again: subject, comparison", and the 12B asked the journalist both questions again,
// five minutes of a step that had none to spare.
const META = { subject: "Macao, Hong Kong and South Korea", comparison: "The next seven lowest in 2023", language: "en" };

describe("askedAgain", () => {
  it("should name a recorded field whose question is asked again", () => {
    expect(askedAgain("In this data, who is the subject of your piece?", META)).toEqual(["subject"]);
  });
  it("should catch the question inside a longer turn", () => {
    expect(askedAgain("Thanks. What does the reader compare it to — last year, the average, the announced target, the next town?", META)).toEqual(["comparison"]);
  });
  it("should catch the language question once a language is recorded", () => {
    expect(askedAgain("In which language is this piece published?", META)).toEqual(["language"]);
  });
  it("should let a question for an open field through", () => {
    expect(askedAgain("What does this data NOT let you conclude?", META)).toEqual([]);
  });
  it("should let a turn through that asks an open field besides a recorded one", () => {
    expect(askedAgain("Who is the subject of your piece? And what does this data NOT let you conclude?", META)).toEqual([]);
  });
  it("should let a turn with no question through", () => {
    expect(askedAgain("Here is the menu of candidates.", META)).toEqual([]);
  });
});
