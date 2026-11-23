import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  movementsFor,
  section,
  stepText,
  storyboardCore,
} from "../src/storyboard-text.ts";

const ROOT = join(import.meta.dir, "..", "..");
const SKILL = readFileSync(join(ROOT, "skills/storyboard/SKILL.md"), "utf8");
const EXCHANGE = readFileSync(
  join(ROOT, "skills/storyboard/references/exchange.md"),
  "utf8",
);
const tokens = (s: string) => Math.ceil(s.length / 3.5);

describe("storyboard text cut to the step", () => {
  it("should keep the core under 3,000 tokens", () => {
    expect(tokens(storyboardCore(SKILL, EXCHANGE))).toBeLessThan(3_000);
  });

  it("should keep the gate rule in the core", () => {
    expect(storyboardCore(SKILL, EXCHANGE)).toContain(
      "## Stop at every human gate",
    );
  });

  it("should keep a section's subsections", () => {
    expect(section(EXCHANGE, "②")).toContain("### The second question at G1");
  });

  it("should stop a section at the next one", () => {
    expect(section(EXCHANGE, "②")).not.toContain("## ③");
  });

  it("should find every numbered movement it maps to", () => {
    for (const m of ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑩"])
      expect(() => section(EXCHANGE, m)).not.toThrow();
  });

  it("should send the hand questions when a hand field is open", () => {
    expect(movementsFor("comparison is missing")).toEqual(["③"]);
  });

  it("should send the format movement for the model-facing format gap", () => {
    expect(
      movementsFor(
        'slot 1: format is missing — ask the journalist "Static, interactive web, video or scrollytelling?"',
      ),
    ).toEqual(["⑥"]);
  });

  it("should send the proposal movement when nothing is chosen", () => {
    expect(
      movementsFor("slot 1: no treatment chosen — call show_candidates"),
    ).toEqual(["⑩"]);
  });

  it("should deliver a movement only once per session", () => {
    const given = new Set<string>();
    stepText(EXCHANGE, "slot 1: size is missing", given);
    expect(stepText(EXCHANGE, "slot 1: size is missing", given)).toBe("");
  });

  it("should keep every delivered step under 4,000 tokens", () => {
    for (const gap of [
      "STORYBOARD.md does not exist yet.",
      "subject is missing",
      "no slot yet",
      "slot 1: no treatment chosen",
    ])
      expect(tokens(stepText(EXCHANGE, gap, new Set()))).toBeLessThan(4_000);
  });
});
