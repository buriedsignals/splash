import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { scopeSentence } from "../craft/_shared/guards.mjs";

// sealed2-wp-rwanda-top (12B, Osaurus, 2026-11-25): the default scope printed "10 / 166 Lower or single chamber only.",
// two bare numbers run into the journalist's sentence.
describe("the sentence a plate prints for rows it leaves out", () => {
  it("should say the count in English words", () => {
    expect(scopeSentence("en")(10, 166)).toBe("10 of 166 shown.");
  });

  it("should say the count in the story's language", () => {
    expect(scopeSentence("fr")(10, 166)).toBe("10 sur 166 affichés.");
  });

  it("should be the bar kit's default scope", () => {
    expect(readFileSync(new URL("../craft/static/bar-and-column.gestures/render-beat.mjs", import.meta.url), "utf8")).toMatch(/scope: beat\.scope \?\? scopeSentence\(front\("language"\)\)/);
  });
});
