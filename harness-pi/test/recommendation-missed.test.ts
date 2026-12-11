// sealed6-gr-summer-maxima, Qwen3.5-9B (2026-12-11): show_candidates said "to a journalist with no preference, recommend
// Box plot"; the journalist said "Δεν ξέρω.", the model recommended Small multiples, and their "Ναι." closed the choice.
import { describe, expect, it } from "bun:test";
import { recommendationMissed } from "../src/grouped-readings.ts";

const menu = { candidates: ["Box plot", "Small multiples"], preferred: "Box plot" };
const miss = (said: string, answers = ["Δεν ξέρω."]) => recommendationMissed(said, { ...menu, answers });

describe("a recommendation against the harness's own", () => {
  it("should be held back when it names the other type alone", () => {
    expect(miss("Since you're unsure, I recommend **Small multiples** — shall we?")).toMatch(/recommend Box plot, not Small multiples/);
  });
  it("should be held back when it recommends the other beside the preferred one", () => {
    expect(miss("Box plot hides little, but I recommend Small multiples. OK?")).toMatch(/recommend Box plot/);
  });
  it("should let the preferred type through", () => {
    expect(miss("I recommend **Box plot** rather than Small multiples. OK?")).toBeUndefined();
  });
  it("should let the menu itself through", () => {
    expect(miss("- **Box plot** (web)\n- **Small multiples** (web)\nWhich one should we produce first?")).toBeUndefined();
  });
  it("should respect the type the journalist named", () => {
    expect(miss("Small multiples then?", ["Small multiples, please."])).toBeUndefined();
  });
  it("should say nothing of a message that names no type", () => {
    expect(miss("In which language is this piece published?")).toBeUndefined();
  });
});
