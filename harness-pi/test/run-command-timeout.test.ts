// A web render whose tick label called itself spun until the 12-minute kill; the driver read exit 137 as a refusal,
// opened a second craft session on the same hung kit, and the cell took 45 minutes. A killed render says it hung,
// and a hang ends the run with its reason instead of another craft.
import { describe, expect, it } from "bun:test";
import { hungRender, mapKeyMissing, outsideBeat, runCommand } from "../src/tools/run.ts";

const bases = { root: import.meta.dir, storyDir: import.meta.dir } as any;

describe("runCommand", () => {
  it("should report a child killed by its time limit as timed out", async () => {
    const r = await runCommand(["bun", "-e", "for(;;){}"], bases, {}, 500);
    expect(r.timedOut).toBe(true);
  });
  it("should not report a child that exits as timed out", async () => {
    const r = await runCommand(["bun", "-e", "process.exit(3)"], bases, {}, 5_000);
    expect(r.timedOut).toBeFalsy();
  });
});

describe("hungRender", () => {
  it("should name the hang when the final render timed out", () => {
    expect(hungRender({ exitCode: 137, stdout: "", stderr: "", timedOut: true }, "1", 6)).toContain("never finished");
  });
  it("should stay silent when the render refused", () => {
    expect(hungRender({ exitCode: 1, stdout: "REFUSED — x", stderr: "" }, "1", 6)).toBeNull();
  });
});

// A map render without MAPTILER_KEY says the fix is not in beat.mjs; the replay of 2026-11-24 still spent eleven
// renders on it. A refusal that names itself unfixable ends the craft with its reason.
describe("outsideBeat", () => {
  const out = "NOTE — title: x\nREFUSED — a map video draws the live MapTiler map, so the render needs MAPTILER_KEY in the environment (this is not something beat.mjs can fix)\n";
  it("should name the reason when the refusal says beat.mjs cannot fix it", () => {
    expect(outsideBeat({ exitCode: 1, stdout: out, stderr: "" }, "1")).toContain("needs MAPTILER_KEY");
  });
  it("should stay silent on a refusal beat.mjs can fix", () => {
    expect(outsideBeat({ exitCode: 1, stdout: "REFUSED — gestures[1].note: states 49,9", stderr: "" }, "1")).toBeNull();
  });
  it("should stay silent on a render that passed", () => {
    expect(outsideBeat({ exitCode: 0, stdout: out, stderr: "" }, "1")).toBeNull();
  });
});

// Rémy: a map is always drawn with a key. A run started without one found out at its first map render.
describe("mapKeyMissing", () => {
  it("should name MAPTILER_KEY when the environment lacks it", () => {
    expect(mapKeyMissing({})).toContain("MAPTILER_KEY");
  });
  it("should pass when the environment carries a key", () => {
    expect(mapKeyMissing({ MAPTILER_KEY: "k" })).toBeNull();
  });
  it("should not count an empty key", () => {
    expect(mapKeyMissing({ MAPTILER_KEY: " " })).toContain("MAPTILER_KEY");
  });
});
