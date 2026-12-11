// sealed6-gr-summer-maxima, 14 runs on both students (2026-12-03/10): the takeaway states Kalamata's maximum and
// Larissa's median over each station's daily readings, the journalist answers "Distribution, station by station", and
// the students gave need 1 (the shape of one distribution), or the comparison family. The menu offered Histogram, Dot
// strip or bars, none of which draws a maximum and a median at once; Box plot does, and was never drawn.
import { beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCsv } from "../../skills/intake/scripts/csv.mjs";
import { profileTable } from "../../skills/intake/scripts/profile.mjs";
import { type Dialogue, storyboardTools } from "../src/tools/storyboard.ts";
import { parseStoryboard } from "../../skills/splash/scripts/gate-contract.mjs";

const call = (tool: { execute: Function }, params: object) => tool.execute("t1", params, undefined, undefined, undefined);
const TWO_KINDS = "In summer 2024 Kalamata recorded the highest daily maximum, 42.6 °C; Larissa had the highest median, 36.4 °C.";

let bases: { root: string; storyDir: string };
let dialogue: Dialogue;
const readings: Record<string, number[]> = {
  Kalamata: [33.1, 42.6, 34, 33, 35.2, 34.4, 33.8],
  Larissa: [36.4, 38, 35, 37.1, 35.9, 36.9, 34.9],
  Corfu: [30.2, 31.5, 29.9, 31, 30.7, 30.1, 29.5],
};
const csv = ["entity,date,tmax_c", ...Object.entries(readings).flatMap(([name, xs]) => xs.map((x, i) => `${name},2024-07-0${i + 1},${x}`))].join("\n");

beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), "grouped-"));
  const storyDir = join(root, "stories", "demo");
  mkdirSync(join(storyDir, "source"), { recursive: true });
  writeFileSync(join(storyDir, "source", "data.csv"), csv);
  writeFileSync(join(storyDir, "source", "profile.json"), JSON.stringify(profileTable(parseCsv(csv) as any)));
  bases = { root, storyDir };
  dialogue = { lastJournalist: "", lastProposal: "" };
});

async function menu(intent: string, pick: object, takeaway = TWO_KINDS): Promise<{ candidates: string[]; text: string }> {
  const tools = storyboardTools(bases, dialogue);
  const say = async (tool: any, params: object, words: string) => {
    dialogue.lastJournalist = words;
    return call(tool, params);
  };
  await say(tools.recordTakeaway, { sentence: takeaway }, takeaway);
  await say(tools.recordSlot, { slot: "1", field: "medium", value: "chart" }, "A chart.");
  await say(tools.recordSlot, { slot: "1", field: "format", value: "web" }, "Interactive web.");
  await say(tools.recordSlot, { slot: "1", field: "intent", value: intent }, intent);
  const out = await call(tools.showCandidates, { slot: "1", ...pick });
  const slot = (parseStoryboard(readFileSync(join(bases.storyDir, "STORYBOARD.md"), "utf8")).meta as any).slots[0];
  return { candidates: slot.candidates ?? [], text: out.content[0].text };
}

describe("a takeaway that states two statistics of grouped readings", () => {
  it("should lead with the box plot when the student reads the need as one distribution's shape", async () => {
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" })).candidates[0]).toBe("Box plot");
  });
  it("should lead with the box plot when the student reads the family as a comparison", async () => {
    expect((await menu("Distribution, station by station.", { family: "1", need: "1" })).candidates[0]).toBe("Box plot");
  });
  it("should build the menu without asking for the need", async () => {
    expect((await menu("Distribution, station by station.", { family: "3" })).candidates[0]).toBe("Box plot");
  });
  it("should not offer a strip or a swarm, which draw one reading per name", async () => {
    const { candidates } = await menu("Distribution, station by station.", { family: "3", need: "2" });
    expect(candidates.filter((c) => /Dot strip|Beeswarm/.test(c))).toEqual([]);
  });
  it("should say why to the student", async () => {
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" })).text).toMatch(/Larissa's median.*Kalamata's maximum|Kalamata's maximum.*Larissa's median/);
  });
  it("should keep the family the journalist names by its own name", async () => {
    expect((await menu("Comparison between categories.", { need: "1" })).candidates[0]).toBe("Bar and column");
  });
  it("should leave the need to the student when the takeaway states one statistic", async () => {
    const one = "In summer 2024 Kalamata recorded the highest daily maximum, 42.6 °C.";
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" }, one)).candidates[0]).toBe("Histogram");
  });
  it("should leave the need to the student when a figure is a median the takeaway does not name", async () => {
    const chance = "In summer 2024 Kalamata reached 42.6 °C while Larissa stood at 36.4 °C.";
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" }, chance)).candidates[0]).toBe("Histogram");
  });
  it("should read the statistics when some days hold no reading", async () => {
    writeFileSync(join(bases.storyDir, "source", "data.csv"), `${csv}\nCorfu,2024-07-08,`);
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" })).candidates[0]).toBe("Box plot");
  });
  // Live on Qwen3.5-9B (2026-12-10): the catalogue's "Not for" says a box hides its readings and sample size, so the
  // student argued the journalist into small multiples, whose kit draws bars and no distribution.
  it("should say the box plot draws every reading beside its box", async () => {
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" })).text).toMatch(/Box plot.*[\s\S]*every reading as a point beside its box/);
  });
  it("should tell the student to recommend the box plot to a journalist with no preference", async () => {
    expect((await menu("Distribution, station by station.", { family: "3", need: "1" })).text).toMatch(/no preference, recommend Box plot/);
  });
});

// sealed6-gr-summer-maxima (12B, 2026-12-11): show_candidates was called before the format, refused, and never called
// again: the student wrote a menu of its own, recommended a histogram twice, and the storyboard hit its cap.
describe("a menu the records already decide", () => {
  const record = async (steps: [string, string, string][], before?: object) => {
    const tools = storyboardTools(bases, dialogue);
    dialogue.lastJournalist = TWO_KINDS;
    await call(tools.recordTakeaway, { sentence: TWO_KINDS });
    let out: any;
    for (const [field, value, words] of steps) {
      dialogue.lastJournalist = words;
      out = await call(tools.recordSlot, { slot: "1", field, value });
      if (before && field === "intent") await call(tools.showCandidates, { slot: "1", ...before }).catch(() => {});
    }
    return out.content[0].text as string;
  };
  const MEDIUM: [string, string, string] = ["medium", "chart", "A chart."];
  const FORMAT: [string, string, string] = ["format", "web", "Interactive web."];
  const intent = (words: string): [string, string, string] => ["intent", words, words];
  const STATIONS = intent("Distribution, station by station.");

  it("should come with the intent, when it is the last thing recorded", async () => {
    expect(await record([MEDIUM, FORMAT, STATIONS])).toMatch(/ask which one:\n- \*\*Box plot\*\*/);
  });
  it("should come with the format, when the intent was recorded first", async () => {
    expect(await record([MEDIUM, STATIONS, FORMAT])).toMatch(/ask which one:\n- \*\*Box plot\*\*/);
  });
  it("should take up the student's own call, refused for want of the format", async () => {
    expect(await record([MEDIUM, intent("Comparison between categories."), FORMAT], { family: "1", need: "1" })).toMatch(/ask which one:\n- \*\*Bar and column\*\*/);
  });
  it("should wait for the student's need when nothing decides it", async () => {
    expect(await record([MEDIUM, FORMAT, intent("Comparison between categories.")])).not.toContain("ask which one:");
  });
});
