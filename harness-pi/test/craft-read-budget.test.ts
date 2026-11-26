import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { craftReads } from "../src/craft-kit.ts";
import { fsTools } from "../src/tools/fs.ts";

function beat() {
  const root = mkdtempSync(join(tmpdir(), "splash-read-budget-"));
  const storyDir = join(root, "stories", "demo");
  const beatDir = join(storyDir, "beats", "1");
  mkdirSync(beatDir, { recursive: true });
  for (const f of [
    "BRIEF.md",
    "DATA-NOTES.md",
    "countries.mjs",
    "source-forms.mjs",
    "data.csv",
  ])
    writeFileSync(join(beatDir, f), `${f}\n`);
  const tools = fsTools({ root, storyDir, ...craftReads(beatDir, "1") });
  const read = (f: string) =>
    tools.readFile.execute(
      f,
      { path: join(beatDir, f) },
      undefined,
      undefined,
      undefined as never,
    );
  return { beatDir, tools, read };
}

// sealed2-fr-europe-lowest run 10 (Qwen3.5-9B on Osaurus, 2026-11-25): sixteen reads and listings of the beat's helpers
// and the story's sources, each answered "Next: write_file of beats/1/beat.mjs", and the craft stopped with no beat.
describe("craft reads — a budget before the beat is written", () => {
  it("should answer the first reads before beat.mjs exists", async () => {
    const { read } = beat();
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    const out = await read("countries.mjs");
    expect((out.content[0] as { text: string }).text).toContain("countries.mjs");
  });

  it("should refuse a read past the budget while beat.mjs is unwritten, naming the write", async () => {
    const { read } = beat();
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    await read("countries.mjs");
    await expect(read("source-forms.mjs")).rejects.toThrow(
      /first message.*write_file of beats\/1\/beat\.mjs/,
    );
  });

  it("should count listings in the budget", async () => {
    const { beatDir, tools, read } = beat();
    await tools.listDir.execute(
      "l",
      { path: beatDir },
      undefined,
      undefined,
      undefined as never,
    );
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    await expect(read("countries.mjs")).rejects.toThrow(
      /write_file of beats\/1\/beat\.mjs/,
    );
  });

  it("should refuse a listing past the budget", async () => {
    const { beatDir, tools, read } = beat();
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    await read("countries.mjs");
    await expect(tools.listDir.execute("l", { path: beatDir }, undefined, undefined, undefined as never)).rejects.toThrow(
      /write_file of beats\/1\/beat\.mjs/,
    );
  });

  // sealed2-fr-europe-lowest run 13 (Qwen3.5-9B on Osaurus, 2026-11-25): the worked example (answered for it) and a
  // misspelt PALETTE.md path spent the budget; then PALETTE.md, DIRECTION.md and STORYBOARD.md — which the kit reads
  // itself — drew five refusals and the craft stopped with no beat.
  it("should not count a read the harness answers for the model", async () => {
    const { read } = beat();
    await read("beat.example.mjs");
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    const out = await read("countries.mjs");
    expect((out.content[0] as { text: string }).text).toContain("countries.mjs");
  });

  it("should answer the story's palette, direction and storyboard past the budget, as read by the kit", async () => {
    const { read } = beat();
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    await read("countries.mjs");
    for (const f of ["../../PALETTE.md", "../../DIRECTION.md", "../../STORYBOARD.md", "../../shared/PALETTE.md"]) {
      const out = await read(f);
      expect((out.content[0] as { text: string }).text).toMatch(/kit reads it itself.*write_file of beats\/1\/beat\.mjs/s);
    }
  });

  // sealed2-fr-korea-lowest (Qwen3.5-9B on Osaurus, 2026-11-26): STORYBOARD.md read fourteen times in a row, each
  // answered with the same text, six minutes before the beat was written.
  it("should refuse an answered read asked a second time, saying it was answered", async () => {
    const { read } = beat();
    await read("../../STORYBOARD.md");
    await expect(read("../../STORYBOARD.md")).rejects.toThrow(/already answered.*write_file of beats\/1\/beat\.mjs/s);
  });

  it("should read again once beat.mjs is written", async () => {
    const { beatDir, read } = beat();
    await read("BRIEF.md");
    await read("DATA-NOTES.md");
    await read("countries.mjs");
    writeFileSync(join(beatDir, "beat.mjs"), "export default {};\n");
    const out = await read("source-forms.mjs");
    expect((out.content[0] as { text: string }).text).toContain("source-forms.mjs");
  });
});

// sealed2-wp-europe-map seeded run 15 (Qwen3.5-9B, 2026-11-26): the gate refused and the model read on to the stop.
describe("craft reads — the gate's refusal narrows the next turn", () => {
  const gateText = async () => {
    const { read } = beat();
    for (const f of ["BRIEF.md", "DATA-NOTES.md", "countries.mjs"]) await read(f);
    return read("source-forms.mjs").then(() => "", (e: Error) => e.message);
  };

  it("should narrow the next turn to write_file on the gate's own refusal", async () => {
    expect(craftReads("/x", "1").narrowOn("read_file", true, await gateText())?.tools).toEqual(["write_file"]);
  });

  // sealed2-wp-half-seats seeded (Qwen3.5-9B on Osaurus, 2026-11-26): ten reads of files the harness answers, the
  // same answered path asked again three times, and the same-failure stop before any beat.
  it("should narrow the next turn to write_file on an answered reread before the beat exists", () => {
    const text = "/x/CONTRACT.md was already answered above, and the answer has not changed: CONTRACT.md is your first message";
    expect(craftReads(mkdtempSync(join(tmpdir(), "splash-narrow-")), "1").narrowOn("read_file", true, text)?.tools).toEqual(["write_file"]);
  });

  it("should not narrow on an answered reread once the beat exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-narrow-"));
    writeFileSync(join(dir, "beat.mjs"), "export default {};\n");
    expect(craftReads(dir, "1").narrowOn("read_file", true, "/x/CONTRACT.md was already answered above, and the answer has not changed")).toBeUndefined();
  });

  it("should not narrow on any other refusal", () => {
    expect(craftReads("/x", "1").narrowOn("read_file", true, "no such file")).toBeUndefined();
  });
});
