import { beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateToolArguments } from "@earendil-works/pi-ai";
import { type Bases, beatTools } from "../src/tools/fs.ts";

// sealed2-fr-world-halved (Qwen3.5-9B on Osaurus, 2026-11-26): the gestures stood four spaces in; the model's old_text
// held the same three lines at column 0, dropping the annotate the refusal asked it to drop. Three edits were refused
// "occurs 0 times", and the craft stopped on the same refusal three times.
const FILE = [
  "export default {",
  "  gestures: [",
  '    { do: "highlight", mark: "Africa" },',
  '    { do: "annotate", mark: "2023 · Africa", note: "Still high" },',
  '    { do: "highlight", mark: "Asia" },',
  "  ],",
  "};",
  "",
].join("\n");
let bases: Bases;
beforeEach(() => {
  const storyDir = mkdtempSync(join(tmpdir(), "splash-editdropindent-"));
  mkdirSync(join(storyDir, "beats", "1"), { recursive: true });
  writeFileSync(join(storyDir, "beats", "1", "beat.mjs"), FILE);
  bases = { storyDir } as Bases;
});

async function send(args: object) {
  const { editFile } = beatTools(bases, "1");
  const call = { type: "toolCall", id: "t", name: "edit_file", arguments: args } as any;
  try {
    const checked = validateToolArguments(editFile as any, call);
    await editFile.execute("t", checked, undefined, undefined, undefined);
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

const beat = () => readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8");
const OLD = '{ do: "highlight", mark: "Africa" },\n{ do: "annotate", mark: "2023 · Africa", note: "Still high" },\n{ do: "highlight", mark: "Asia" },';
const NEW = '{ do: "highlight", mark: "Africa" },\n{ do: "highlight", mark: "Asia" },';

describe("edit_file whose old_text drops the indentation every line of the passage carries", () => {
  it("should apply the edit at the file's own indentation", async () => {
    await send({ old_text: OLD, new_text: NEW });
    expect(beat()).toBe(FILE.replace('    { do: "annotate", mark: "2023 · Africa", note: "Still high" },\n', ""));
  });

  it("should still refuse an old_text that differs by more than indentation", async () => {
    expect(await send({ old_text: OLD.replace("Still high", "Still low"), new_text: NEW })).toContain("occurs 0 times");
  });

  it("should refuse when the unindented lines stand in the file twice", async () => {
    writeFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), `${FILE}  ${FILE.split("\n").slice(2, 5).join("\n  ")}\n`);
    expect(await send({ old_text: OLD, new_text: NEW })).toContain("occurs 0 times");
  });
});
