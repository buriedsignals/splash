// sealed6-gr-debt-change (gemma-4-12b, 2026-12-09): the student read row["debt_mio_eur"], which its own renders answer
// (bun --preload named-rows-preload.mjs) and the driver's final render did not (bare `bun render-beat.mjs`): every
// sum printed NaN at the final render only, and the story was never delivered. One command renders a beat everywhere.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const { beatRenderCommand } = await import(join(import.meta.dir, "..", "src", "tools", "run.ts"));

describe("a beat's render command", () => {
  it("should read data.json rows by column name", () => {
    expect(beatRenderCommand("/x/render-beat.mjs").slice(0, 3)).toEqual(["bun", "--preload", join(import.meta.dir, "..", "src", "named-rows-preload.mjs")]);
  });
  it("should be the command the driver's final render runs", () => {
    expect(readFileSync(join(import.meta.dir, "..", "src", "driver.ts"), "utf8")).not.toMatch(/runCommand\(\["bun", join\(beatDir, "render-beat\.mjs"\)\]/);
  });
});
