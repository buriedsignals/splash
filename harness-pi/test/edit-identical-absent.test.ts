import { beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Bases, beatTools, fsTools } from "../src/tools/fs.ts";

// sealed2-fr-korea-lowest rerun k (12B, Osaurus, 2026-11-25): the render asked for note "Both < 0.72"; the 12B put the
// corrected line in old_text AND new_text, the file still held "Both < 0.75", and five answers of "this edit changes
// nothing — call render_beat" ended the craft on the same-failure stop. The edit did not change nothing: it missed.
const NOW = '    { do: "compare", marks: ["A", "B"], note: "Both < 0.75" },';
const WANT = '    { do: "compare", marks: ["A", "B"], note: "Both < 0.72" },';
let bases: Bases;
beforeEach(() => {
  const storyDir = mkdtempSync(join(tmpdir(), "splash-identical-"));
  mkdirSync(join(storyDir, "beats", "1"), { recursive: true });
  writeFileSync(join(storyDir, "beats", "1", "beat.mjs"), `export default {\n  gestures: [\n${NOW}\n  ],\n};\n`);
  bases = { root: storyDir, storyDir } as Bases;
});
const beat = () => readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8");
const viaBeat = (args: object) => beatTools(bases, "1").editFile.execute("t", args as never, undefined, undefined, undefined as never);
const viaFs = (args: object) =>
  fsTools(bases).editFile.execute("t", { path: "beats/1/beat.mjs", ...args } as never, undefined, undefined, undefined as never);

describe("edit whose old_text equals new_text and is not in the file", () => {
  it("should not say the edit changes nothing on edit_beat", async () => {
    await expect(viaBeat({ old_text: WANT, new_text: WANT })).rejects.not.toThrow(/changes nothing/);
  });
  it("should say old_text is not in the file on edit_beat", async () => {
    await expect(viaBeat({ old_text: WANT, new_text: WANT })).rejects.toThrow(/not in beats\/1\/beat\.mjs/);
  });
  it("should quote the file's own line to copy into old_text", async () => {
    await expect(viaBeat({ old_text: WANT, new_text: WANT })).rejects.toThrow("Both < 0.75");
  });
  it("should say old_text is not in the file on edit_file", async () => {
    await expect(viaFs({ old_text: WANT, new_text: WANT })).rejects.toThrow(/not in beats\/1\/beat\.mjs/);
  });
  it("should leave the file unchanged", async () => {
    await viaBeat({ old_text: WANT, new_text: WANT }).catch(() => {});
    expect(beat()).toContain("Both < 0.75");
  });
  it("should still say an identical edit of a line the file holds changes nothing", async () => {
    await expect(viaBeat({ old_text: NOW, new_text: NOW })).rejects.toThrow(/changes nothing/);
  });
});
