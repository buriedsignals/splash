// sealed6-gr-summer-maxima live on Qwen3.5-9B (2026-12-10): the exchange names references/type-survey.md (51 kB) and
// chart-choice.md (28 kB), the student read both, and each turn after them took 80 to 120 s instead of 25: eight of the
// storyboard's twenty minutes, spent on ranking the types, which show_candidates does. 11 of 158 sealed sessions did.
import { describe, expect, it } from "bun:test";
import { STORYBOARD_ANSWERED } from "../src/storyboard-reads.ts";

const reply = (path: string) => STORYBOARD_ANSWERED.find((a) => a.match.test(path))?.reply;

describe("a storyboard session's read of the type references", () => {
  it("should answer the type survey with the tool that ranks the types", () => {
    expect(reply("references/type-survey.md")).toMatch(/show_candidates/);
  });
  it("should answer the chart choice the same way", () => {
    expect(reply("skills/storyboard/references/chart-choice.md")).toMatch(/show_candidates/);
  });
  it("should still answer a hunt for the Datawrapper mapping", () => {
    expect(reply("skills/dw-beat/references/datawrapper.md")).toBeDefined();
  });
  it("should let the story's own files be read", () => {
    expect(reply("source/article.md")).toBeUndefined();
  });
  it("should be what the driver gives the storyboard session", async () => {
    expect(await Bun.file(`${import.meta.dir}/../src/driver.ts`).text()).toMatch(/answered: STORYBOARD_ANSWERED/);
  });
});
