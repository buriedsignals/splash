import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { nextAction } from "../src/stops.ts";

describe("nextAction", () => {
  it("should name the server's message on a provider error", () => {
    expect(nextAction("provider error 3x: context length exceeded")).toContain("(context length exceeded)");
  });

  it("should send the member to the open question when nothing was recorded", () => {
    expect(nextAction("no first record in 16 model turns", "takeaway is missing")).toContain("What is still missing: takeaway is missing");
  });

  it("should point at the refusal's working value after refused calls", () => {
    expect(nextAction("3 tool calls refused in a row")).toContain("a value that works");
  });

  it("should offer thinking off after hidden-reasoning cuts", () => {
    expect(nextAction("hidden reasoning cut 3x")).toContain("thinking off");
  });

  it("should say a cap loses nothing", () => {
    expect(nextAction("20 min cap")).toContain("Nothing is lost");
  });

  it("should tell the member to restart a server that ignored the abort", () => {
    expect(nextAction("30 min cap; the provider did not end the turn 60 s after the abort")).toContain("Restart the server");
  });

  it("should give no action when the session is done", () => {
    expect(nextAction("done")).toBe("");
  });

  it("should give every stop converse can produce an action", () => {
    const src = readFileSync(join(import.meta.dir, "../src/conversation.ts"), "utf8");
    const labels = [...src.matchAll(/stop (?:\|\|)?= [`"]([^`"]+)[`"]/g)]
      .map((m) => m[1].replace(/\$\{[^}]+\}/g, "3"))
      .filter((l) => l !== "done" && l !== "ended")
      .concat("round cap");
    expect(labels.length).toBeGreaterThan(8);
    for (const l of labels) expect(nextAction(l)).not.toMatch(/^The session stopped/);
  });
});
