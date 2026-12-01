import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { capHits, classifyRefusal, refusalsIn } from "../eval/refusal-class.ts";

describe("classifyRefusal", () => {
  it("should put a refusal that names the field and a value that works in class A", () => {
    expect(classifyRefusal("REFUSED: title states 15 — the drawn values are 12.4 and 18.1; use one of them")).toBe("a");
  });

  it("should put a refusal that names the field only in class B", () => {
    expect(classifyRefusal("REFUSED: title figure not drawn")).toBe("b");
  });

  it("should put a raw runtime error in class C", () => {
    expect(classifyRefusal("RangeError: Maximum call stack size exceeded")).toBe("c");
  });

  it("should judge a render's last REFUSED line, not the notes printed before it", () => {
    const render = "$ beats/1/render-beat.mjs\nexit 1\nstdout:\nNOTE — limits: a value that works: drop it\nREFUSED — Maximum call stack size exceeded.";
    expect(classifyRefusal(render)).toBe("c");
  });

  it("should read a file system error as class C", () => {
    expect(classifyRefusal("EISDIR: illegal operation on a directory, read")).toBe("c");
  });

  it("should read a missing path that lists what exists as class A", () => {
    expect(classifyRefusal("skills/doctrine/references/palette does not exist; skills/doctrine/references/ holds: anti-patterns.md, design-rubric.md.")).toBe("a");
  });
});

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe("cap hits", () => {
  it("should record a storyboard cap stop as capHits.storyboard = 1", () => {
    const steps = [
      { owner: "skill:storyboard", stop: "20 min cap", seconds: 1200 },
      { owner: "skill:chart-beat", stop: "harness", seconds: 300 },
    ];
    expect(capHits(steps)).toEqual({ storyboard: 1, craft: 0, other: 0 });
  });

  it("should count the editor's and a craft skill's caps under their phases", () => {
    const steps = [
      { owner: "persona:editor", stop: "20 min cap", seconds: 1200 },
      { owner: "skill:map-web", stop: "tool-call cap", seconds: 900 },
      { owner: "skill:deliver", stop: "8 min cap", seconds: 480 },
    ];
    expect(capHits(steps)).toEqual({ storyboard: 1, craft: 1, other: 1 });
  });
});

describe("craft cap hits", () => {
  it("should count a craft session's cap from the transcript line the driver writes", () => {
    const steps = [{ owner: "skill:map-web", stop: "harness", seconds: 900 }];
    expect(capHits(steps, ["STORYBOARD stop: done", "CRAFT stop: 15 min cap", "CRAFT stop: done"]).craft).toBe(1);
  });
});

describe("refusalsIn", () => {
  it("should classify every errored tool result in a story's session logs", () => {
    const dir = mkdtempSync(join(tmpdir(), "refusal-class-"));
    dirs.push(dir);
    mkdirSync(join(dir, "skill-chart-beat", "story-1"), { recursive: true });
    const result = (text: string, isError: boolean) =>
      JSON.stringify({ type: "message", message: { role: "toolResult", toolName: "render_beat", isError, content: [{ type: "text", text }] } });
    writeFileSync(
      join(dir, "skill-chart-beat", "story-1", "s.jsonl"),
      [result("REFUSED — breaks leave one class — a value that works: breaks: [20, 40]", true), result("REFUSED: title figure not drawn", true), result("ENOENT: no such file", true), result("rendered", false)].join("\n"),
    );
    expect(refusalsIn(dir)).toEqual({ a: 1, b: 1, c: 1 });
  });
});
