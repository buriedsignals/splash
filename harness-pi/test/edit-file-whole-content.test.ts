import { beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateToolArguments } from "@earendil-works/pi-ai";
import { type Bases, beatTools } from "../src/tools/fs.ts";

// gx-beeswarm static, 26B-A4B (gx-beeswarm-seeded-local26-1794825350813): edit_file sent write_file's arguments
// ({ content }) twelve times; Pi's schema error ("new_text: must have required properties") never named write_file,
// and the beat stayed unchanged under the same refusal.
let bases: Bases;
beforeEach(() => {
  const storyDir = mkdtempSync(join(tmpdir(), "splash-editwhole-"));
  mkdirSync(join(storyDir, "beats", "1"), { recursive: true });
  writeFileSync(join(storyDir, "beats", "1", "beat.mjs"), "const a = 1;\nexport default a;\n");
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

describe("edit_file given a whole file's content", () => {
  it("should name write_file as the call that takes content", async () => {
    expect(await send({ content: "const a = 2;\nexport default a;\n" })).toContain("call write_file");
  });
  it("should leave the beat unchanged", async () => {
    await send({ content: "const a = 2;\nexport default a;\n" });
    expect(readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8")).toBe("const a = 1;\nexport default a;\n");
  });
  it("should still edit from old_text and new_text", async () => {
    await send({ old_text: "a = 1", new_text: "a = 2" });
    expect(readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8")).toBe("const a = 2;\nexport default a;\n");
  });
  it("should still ask for new_text when only old_text comes", async () => {
    expect(await send({ old_text: "a = 1" })).toContain("new_text");
  });
});

// gx-small-multiples web, Qwen3.5-9B (gx-small-multiples-web-seeded-osaurus-qwen-1794851937653): { old_text, content }
// three times, content being the replacement; each refusal said only "missing: new_text".
describe("edit_file given old_text and content", () => {
  it("should apply content as the text that replaces old_text", async () => {
    await send({ old_text: "a = 1", content: "a = 2" });
    expect(readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8")).toBe("const a = 2;\nexport default a;\n");
  });
});

// sealed6-gr-summer-maxima, Qwen3.5-9B (2026-12-10): { content: <the whole corrected module>, old_text: "", new_text }
// was refused with "old_text occurs 3642 times".
describe("edit_file given an empty old_text", () => {
  it("should write content when it is the whole module", async () => {
    await send({ old_text: "", new_text: "const b = 1;", content: "const b = 1;\nexport default b;\n" });
    expect(readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8")).toBe("const b = 1;\nexport default b;\n");
  });
  it("should write nothing when content is a part of the module", async () => {
    await send({ old_text: "", new_text: "const b = 1;", content: "const b = 1;\n" });
    expect(readFileSync(join(bases.storyDir, "beats", "1", "beat.mjs"), "utf8")).toBe("const a = 1;\nexport default a;\n");
  });
  it("should say how to add lines", async () => {
    expect(await send({ old_text: "", new_text: "const b = 1;" })).toMatch(/old_text is empty.*copy one exact line/);
  });
});

// Run 5 of the same story (2026-12-11): five minutes of writing, { old_text: <the whole file>, content: <the whole
// corrected module> }, refused as "edit too large (old_text 9574 + new_text 9171 characters)".
describe("edit_file given the whole file as old_text", () => {
  const long = (v: number) => `const a = ${v};\n${"// a line that says nothing\n".repeat(300)}export default a;\n`;
  const beat = () => join(bases.storyDir, "beats", "1", "beat.mjs");
  it("should write the whole module that replaces it", async () => {
    writeFileSync(beat(), long(1));
    await send({ old_text: long(1).trim(), content: long(2) });
    expect(readFileSync(beat(), "utf8")).toBe(long(2));
  });
  it("should still refuse a large edit of a part of the file", async () => {
    writeFileSync(beat(), `const z = 0;\n${long(1)}`);
    expect(await send({ old_text: long(1), new_text: long(2) })).toContain("edit too large");
  });
});
