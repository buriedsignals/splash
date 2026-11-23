import { describe, expect, it } from "bun:test";
import { idleRender } from "../eval/idle-render.ts";

describe("the harness's own render after idle edits", () => {
  it("should not count a refusal returned as an error result as a pass", async () => {
    const v = await idleRender(async () => ({ isError: true, content: [{ text: "REFUSED — gestures[3]: pull-back leaves the map" }] }));
    expect(v.passed).toBe(false);
  });
  it("should count a clean render as a pass", async () => {
    expect((await idleRender(async () => ({ content: [{ text: "rendered" }] }))).passed).toBe(true);
  });
  it("should not count a thrown error as a pass", async () => {
    expect((await idleRender(async () => { throw new Error("boom"); })).passed).toBe(false);
  });
});
