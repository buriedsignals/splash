import { describe, expect, it } from "bun:test";
import { join, resolve } from "node:path";
import { checkEditorProposals, describeProposals, editorBrief } from "../src/editor-check.ts";

const STORY = join(resolve(import.meta.dirname, "../.."), "stories/stress-p-transport-ridership");
const reply = (takeaway: string, evidence: string[]) =>
  "```json\n" + JSON.stringify({ status: "ready", proposals: [{ takeaway, evidence, limits: [] }] }) + "\n```";

describe("editor proposals checked by code", () => {
  it("should flag a number the sources do not hold", () => {
    const [p] = checkEditorProposals(reply("Aveiro is the smallest network.", ["data.csv: Aveiro 14.7 million trips"]), STORY)!;
    expect(p.unsourcedNumbers).toEqual(["14.7"]);
  });

  it("should flag nothing when every number is in the sources", () => {
    const [p] = checkEditorProposals(reply("Lisboa carries 214 of the 394 million trips.", ["data.csv: Lisboa 214"]), STORY)!;
    expect(p.unsourcedNumbers).toEqual([]);
  });

  it("should read each CSV cell as its own number", () => {
    const [p] = checkEditorProposals(reply("Faro has a 9 km network.", ["data.csv: Faro 11 million trips, 9 km, 2025"]), STORY)!;
    expect(p.unsourcedNumbers).toEqual([]);
  });

  it("should read a number written with thousands separators", () => {
    const [p] = checkEditorProposals(reply("Lisboa has 545,000 residents.", []), STORY)!;
    expect(p.unsourcedNumbers).toEqual([]);
  });

  it("should carry Splash's grounding verdict for the takeaway", () => {
    const [p] = checkEditorProposals(reply("Lisboa carries 214 of the 394 million trips.", []), STORY)!;
    expect(p.grounding).toBe("supported");
  });

  it("should return null for a reply with no proposals", () => {
    expect(checkEditorProposals("I could not read the sources.", STORY)).toBeNull();
  });
});

// stress-v (Qwen3.5-9B, 2026-11-12): given read_file, the editor read a finished proof of the same story under proof/ and
// returned an empty reply. Code hands it the frozen sources; it has nothing else to read.
describe("the editor's brief", () => {
  it("should carry the frozen article and data in the message itself", () => {
    const brief = editorBrief(STORY);
    expect(brief).toContain("Lisboa");
    expect(brief).toMatch(/source\/article\.md[\s\S]*source\/data\.csv[\s\S]*source\/profile\.json/);
  });
});

// sealed6-gr-summer-maxima, Qwen3.5-9B (2026-12-11): "Kalamata broke its 2023 record", and under it, "44.4 is false,
// wait … so 2024 did NOT break the record". The claim was written before its evidence, and offered to the journalist.
describe("a proposal its own evidence takes back", () => {
  const two = (...ps: { takeaway: string; evidence: string[] }[]) => JSON.stringify({ proposals: ps.map((p) => ({ ...p, limits: [] })) });
  const broken = { takeaway: "Lisboa broke its record.", evidence: ["data.csv: Lisboa 214 > 394 (is false, wait, 394 is the total)."] };
  const sound = { takeaway: "Lisboa carries 214 of the 394 million trips.", evidence: ["data.csv: Lisboa 214"] };
  it("should not be offered", () => {
    expect(describeProposals(checkEditorProposals(two(broken, sound), STORY)!)).not.toContain("broke its record");
  });
  it("should leave the others offered", () => {
    expect(describeProposals(checkEditorProposals(two(broken, sound), STORY)!)).toMatch(/^1\. Lisboa carries 214/);
  });
  it("should say so when none is left", () => {
    expect(describeProposals(checkEditorProposals(two(broken), STORY)!)).toMatch(/None of the editor's proposals held.*article/);
  });
  it("should keep evidence that only uses the word wait in a name", () => {
    const p = { takeaway: sound.takeaway, evidence: ["article.md: passengers wait 5 minutes in Lisboa, 214 million trips"] };
    expect(describeProposals(checkEditorProposals(two(p), STORY)!)).toContain("Lisboa carries 214");
  });
  it("should offer a supported takeaway before one nothing confirms", () => {
    const vague = { takeaway: "Metros matter to cities.", evidence: ["article.md"] };
    expect(describeProposals(checkEditorProposals(two(vague, sound), STORY)!)).toMatch(/^1\. Lisboa carries 214/);
  });
});

describe("the order the editor is asked to write in", () => {
  it("should put the evidence before the takeaway it proves", () => {
    expect(editorBrief(STORY)).toMatch(/evidence first.*limits.*takeaway last/s);
  });
  it("should ask for the figures that prove the takeaway", () => {
    expect(editorBrief(STORY)).toMatch(/takeaway[^.]*states the figures/);
  });
});
