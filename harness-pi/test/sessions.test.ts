import { describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dropEmptyTurns, hasSession, type SessionKey, sessionDir, thinkingLevel } from "../src/sessions.ts";

const key = (over: Partial<SessionKey> = {}): SessionKey => ({
  story: "demo",
  owner: "persona:designer",
  slot: "1",
  attempt: 1,
  ...over,
});

describe("session keys", () => {
  it("should place a session under its story, owner, slot and attempt", () => {
    expect(sessionDir("/run", key())).toBe(
      "/run/.splash-harness/sessions/demo/persona-designer/1-1",
    );
  });

  it("should give the designer's review of slot 2 a different session from slot 1", () => {
    expect(sessionDir("/run", key({ slot: "2" }))).not.toBe(
      sessionDir("/run", key()),
    );
  });

  it("should give a routed-back revision a fresh attempt directory", () => {
    const first = sessionDir(
      "/run",
      key({ owner: "skill:chart-beat", attempt: 1 }),
    );
    const second = sessionDir(
      "/run",
      key({ owner: "skill:chart-beat", attempt: 2 }),
    );
    expect(second).not.toBe(first);
  });

  it("should report a session only once a session file exists in its directory", async () => {
    const root = await mkdtemp(join(tmpdir(), "splash-sessions-"));
    expect(hasSession(root, key())).toBe(false);
    await mkdir(sessionDir(root, key()), { recursive: true });
    expect(hasSession(root, key())).toBe(false);
    await writeFile(join(sessionDir(root, key()), "s.jsonl"), "{}\n");
    expect(hasSession(root, key())).toBe(true);
  });
});

describe("thinkingLevel", () => {
  it("should run thinking off with the env unset", () => {
    expect(thinkingLevel({})).toBe("off");
  });

  it("should run thinking on for every arm when SPLASH_THINKING is on", () => {
    expect(thinkingLevel({ SPLASH_THINKING: "on" })).toBe("medium");
  });

  it("should refuse a level Pi does not know, naming the ones it does", () => {
    expect(() => thinkingLevel({ SPLASH_THINKING: "loud" })).toThrow(/use off, on, minimal/);
  });
});

// Tom's L5 (tuning-12b.md:217-221): empty assistant turns left in context draw more empty turns.
describe("dropEmptyTurns", () => {
  const user = (text: string) => ({ role: "user", content: text, timestamp: 0 });
  const said = (content: unknown[]) => ({ role: "assistant", content, timestamp: 0 });

  it("should drop an assistant turn that said nothing and called no tool", () => {
    const out = dropEmptyTurns([user("a"), said([{ type: "thinking", thinking: "hm" }]), user("b")] as never);
    expect((out as { role: string }[]).some((m) => m.role === "assistant")).toBe(false);
  });

  it("should merge the two user turns the drop leaves side by side", () => {
    const out = dropEmptyTurns([user("a"), said([{ type: "text", text: "  " }]), user("b")] as never);
    expect((out as { content: unknown }[]).map((m) => JSON.stringify(m.content))).toEqual([
      JSON.stringify([{ type: "text", text: "a" }, { type: "text", text: "b" }]),
    ]);
  });

  it("should keep an assistant turn that called a tool", () => {
    const call = said([{ type: "toolCall", id: "1", name: "x", arguments: {} }]);
    expect(dropEmptyTurns([user("a"), call] as never)).toHaveLength(2);
  });

  it("should keep an assistant turn that said something", () => {
    expect(dropEmptyTurns([user("a"), said([{ type: "text", text: "ok" }])] as never)).toHaveLength(2);
  });
});
