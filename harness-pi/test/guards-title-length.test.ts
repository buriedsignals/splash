// A title stays within two lines at its format's width, and the takeaway is still drawn on the beat (plan U12, R8).
// The audit's sealed5 renders printed 30-word takeaways as four-line headlines over the plate.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { applyStoryboard, TITLE_TWO_LINES } from "../craft/_shared/guards.mjs";

const LONG =
  "Brazil's Northeast holds 9 of the 10 states with the highest poverty rate, led by Maranhão at 51.2 per cent of its people in 2023.";
const SHORT =
  "Northeast: 9 of the 10 states with the highest poverty rate; Maranhão at 51.2 per cent (2023).";
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

/** A beat directory under a storyboard whose slot 1 has this takeaway and size. */
const beatDir = (takeaway: string, size = "landscape") => {
  const root = mkdtempSync(join(tmpdir(), "splash-title-length-"));
  dirs.push(root);
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(root, "STORYBOARD.md"),
    `---\ntakeaway: "${takeaway}"\nlanguage: en\nslots:\n  - id: 1\n    format: static\n    size: ${size}\n---\n`,
  );
  return dir;
};
const run = (beat: Record<string, unknown>, dir: string) => (
  applyStoryboard(beat, dir),
  beat
);

describe("the title's two-line measure", () => {
  it("should print a shorter form that keeps the claim when the takeaway runs past two lines at landscape", () => {
    const beat = run(
      { title: [LONG, SHORT], limits: "Estimates from the 2023 survey." },
      beatDir(LONG),
    );
    expect(beat.title).toEqual([SHORT]);
  });

  it("should move the takeaway to the head of the standfirst when the title no longer prints it", () => {
    const beat = run(
      { title: [LONG, SHORT], limits: "Estimates from the 2023 survey." },
      beatDir(LONG),
    );
    expect(beat.limits).toBe(`${LONG} Estimates from the 2023 survey.`);
  });

  it("should head the standfirst with the takeaway, then offer its first form alone for a column with no room", () => {
    const beat = run(
      {
        title: [LONG, SHORT],
        limits: ["Estimates from the 2023 survey.", "2023 survey."],
      },
      beatDir(LONG),
    );
    const said = /[.!?…]$/.test(LONG) ? LONG : `${LONG}.`;
    const own = (beat.limits as string[]).map((f) => (f.startsWith(said) ? `T+${f.slice(said.length).trim()}` : f));
    expect(own).toEqual(["T+Estimates from the 2023 survey.", "Estimates from the 2023 survey.", "T+2023 survey."]);
  });

  it("should leave a 60-character takeaway as the title, unchanged", () => {
    const takeaway = "Maranhão has the highest poverty rate, at 51.2 per cent.";
    const beat = run(
      { title: [takeaway], limits: "Estimates." },
      beatDir(takeaway),
    );
    expect([beat.title, beat.limits]).toEqual([[takeaway], "Estimates."]);
  });

  it("should still drop a shorter form that leaves out the takeaway's figure", () => {
    const beat = run(
      {
        title: [LONG, "The Northeast is the poorest region."],
        limits: "Estimates.",
      },
      beatDir(LONG),
    );
    expect(beat.title).toEqual([LONG]);
  });

  it("should measure portrait narrower than landscape", () => {
    expect(TITLE_TWO_LINES.portrait).toBeLessThan(TITLE_TWO_LINES.landscape);
  });

  it("should cap a portrait title that fits landscape's two lines", () => {
    const mid =
      "In 2023 Maranhão had the highest poverty rate of all, at 51.2 per cent.";
    const short = "Maranhão 2023: top poverty rate, 51.2%";
    expect(mid.length).toBeLessThanOrEqual(TITLE_TWO_LINES.landscape);
    const beat = run(
      { title: [mid, short], limits: "Estimates." },
      beatDir(mid, "portrait"),
    );
    expect(beat.title).toEqual([short]);
  });

  it("should keep a too-long takeaway with no shorter form as the title", () => {
    const beat = run({ title: [LONG], limits: "Estimates." }, beatDir(LONG));
    expect([beat.title, beat.limits]).toEqual([[LONG], "Estimates."]);
  });
});
