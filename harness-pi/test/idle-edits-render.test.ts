import { beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Bases, beatTools } from "../src/tools/fs.ts";

// gx-waterfall-bridge, Qwen3.5-9B repair replay (2026-11-22): nine edits and writes that changed nothing, each answered
// "call render_beat", and render_beat never called. The harness knows the next step: on the second idle call in a row
// it renders the beat itself and hands the result back.
const BEAT = 'export default {\n  title: "t",\n};\n';
let bases: Bases;
let renders: number;
const render = async () => {
  renders += 1;
  return "rendered renders/x.png";
};
beforeEach(() => {
  const storyDir = mkdtempSync(join(tmpdir(), "splash-idle-"));
  mkdirSync(join(storyDir, "beats", "1"), { recursive: true });
  writeFileSync(join(storyDir, "beats", "1", "beat.mjs"), BEAT);
  bases = { root: storyDir, storyDir } as Bases;
  renders = 0;
});
const same = { old_text: 'title: "t"', new_text: 'title: "t"' };
const run = (
  tool: { execute: (...a: never[]) => Promise<unknown> },
  args: object,
) =>
  (
    tool.execute as (
      ...a: unknown[]
    ) => Promise<{ content: { text: string }[] }>
  )("t", args);
const settle = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: Error) => e.message,
  );

describe("edits and writes that change nothing, twice in a row", () => {
  it("should still refuse the first idle edit without rendering", async () => {
    const { editFile } = beatTools(bases, "1", { render });
    await settle(run(editFile, same));
    expect(renders).toBe(0);
  });

  it("should render the beat on the second idle call", async () => {
    const { editFile, writeFile } = beatTools(bases, "1", { render });
    await settle(run(editFile, same));
    const out = await run(writeFile, { content: BEAT });
    expect([
      renders,
      /rendered renders\/x\.png/.test(out.content[0].text),
    ]).toEqual([1, true]);
  });

  it("should count again from zero after a write that changes the file", async () => {
    const { editFile } = beatTools(bases, "1", { render });
    await settle(run(editFile, same));
    await run(editFile, { old_text: 'title: "t"', new_text: 'title: "u"' });
    await settle(
      run(editFile, { old_text: 'title: "u"', new_text: 'title: "u"' }),
    );
    expect(renders).toBe(0);
  });

  it("should keep refusing when no render is given", async () => {
    const { editFile } = beatTools(bases, "1");
    await settle(run(editFile, same));
    expect(await settle(run(editFile, same))).toMatch(/changes nothing/);
  });
});
