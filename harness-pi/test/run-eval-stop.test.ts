// Stopping run-eval stops its run. Killing run-eval left its cli.ts child talking to Osaurus, and that orphan's Qwen
// turns, interleaved with the next run's classifier calls to the 12B, had every classifier call cancelled
// (sealed2-fr-europe-lowest runs 6 and 7, Osaurus, 2026-11-25).

import { describe, expect, it } from "bun:test";
import { join } from "node:path";

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("run-eval's child on a stop", () => {
  it("should not outlive a SIGTERM to run-eval", async () => {
    const parent = Bun.spawn(
      [
        "bun",
        "-e",
        `import { forwardStop } from ${JSON.stringify(join(import.meta.dir, "../eval/run-eval.ts"))};
         const child = Bun.spawn(["sleep", "60"]); forwardStop(child); console.log(child.pid); await child.exited;`,
      ],
      { stdout: "pipe" },
    );
    const reader = parent.stdout.getReader();
    const childPid = Number(new TextDecoder().decode((await reader.read()).value).trim());
    expect(Number.isInteger(childPid) && childPid > 1).toBe(true);
    if (!(childPid > 1)) return;
    parent.kill("SIGTERM");
    await parent.exited;
    await Bun.sleep(300);
    const survived = alive(childPid);
    if (survived) process.kill(childPid);
    expect(survived).toBe(false);
  });
});
