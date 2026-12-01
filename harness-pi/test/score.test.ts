import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { keptLayout, liveLayout, type RunScore, releaseDecision, runFidelity, scoreRun } from "../eval/score.ts";

const CHECKOUT = resolve(import.meta.dirname, "../..");
const STORY = "stress-p-transport-ridership";

const msg = (role: string, extra: object) => ({ type: "message", timestamp: "2026-10-25T12:00:00Z", message: { role, ...extra } });
const call = (name: string) => msg("assistant", { content: [{ type: "toolCall", id: "c", name, arguments: {} }] });
const result = (toolName: string, isError = false) => msg("toolResult", { toolName, isError, content: [{ type: "text", text: isError ? "refused" : "ok" }] });

async function runRoot(sessions: Record<string, object[]>) {
  const root = await mkdtemp(join(tmpdir(), "splash-score-"));
  cpSync(join(CHECKOUT, "stories", STORY, "source"), join(root, "stories", STORY, "source"), { recursive: true });
  for (const [owner, entries] of Object.entries(sessions)) {
    const dir = join(root, ".splash-harness", "sessions", STORY, owner, "1-1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "s.jsonl"), entries.map((e) => JSON.stringify(e)).join("\n"));
  }
  return root;
}

const score = (completed: boolean, gateRefusals: number, faithful = true): RunScore => ({
  story: "x", phase: completed ? "done" : "storyboard", completed, gateRefusals, toolErrors: 0, turns: 0, seconds: 0, craftWithoutLook: [], failures: [], phaseSeconds: {}, refusals: { a: 0, b: 0, c: 0 }, capHits: { storyboard: 0, craft: 0, other: 0 },
  faithfulHeadline: { headline: true, credit: true }, faithful, defects: [], notRescorable: [],
});

describe("run score", () => {
  it("should count each errored tool result in its refusal class", async () => {
    const root = await runRoot({ "skill-chart-beat": [call("render_beat"), result("render_beat", true), call("read_file"), msg("toolResult", { toolName: "read_file", isError: true, content: [{ type: "text", text: "ENOENT: no such file" }] })] });
    expect((await scoreRun(root, STORY)).refusals).toEqual({ a: 0, b: 1, c: 1 });
  });

  it("should read a storyboard cap stop from the run report", async () => {
    const root = await runRoot({});
    mkdirSync(join(root, ".splash-harness"), { recursive: true });
    writeFileSync(join(root, ".splash-harness", "report.json"), JSON.stringify({ steps: [{ owner: "persona:editor", stop: "20 min cap", seconds: 1200 }] }));
    expect((await scoreRun(root, STORY)).capHits.storyboard).toBe(1);
  });

  it("should flag a craft session whose last write comes after its last look", async () => {
    const root = await runRoot({ "skill-chart-beat": [call("look"), result("look"), call("write_file"), result("write_file")] });
    expect((await scoreRun(root, STORY)).craftWithoutLook).toHaveLength(1);
  });

  it("should not flag a craft session that looked after writing", async () => {
    const root = await runRoot({ "skill-chart-beat": [call("write_file"), result("write_file"), call("look"), result("look")] });
    expect((await scoreRun(root, STORY)).craftWithoutLook).toHaveLength(0);
  });

  it("should count a refused record as a gate refusal and a failure point", async () => {
    const root = await runRoot({ "skill-storyboard": [call("record_takeaway"), result("record_takeaway", true), call("read_file"), result("read_file", true)] });
    const s = await scoreRun(root, STORY);
    expect([s.gateRefusals, s.toolErrors, s.failures[0].tool]).toEqual([1, 2, "record_takeaway"]);
  });

  it("should score a story that has not reached done as not completed", async () => {
    const root = await runRoot({});
    expect((await scoreRun(root, STORY)).completed).toBe(false);
  });
});

describe("release rule", () => {
  it("should ship stock when it completes more runs", () => {
    expect(releaseDecision([score(true, 5), score(true, 5)], [score(true, 0), score(false, 0)])).toBe("ship stock");
  });

  it("should ship the tune when it completes as many with fewer gate refusals", () => {
    expect(releaseDecision([score(true, 5)], [score(true, 2)])).toBe("ship tuned");
  });

  it("should ship stock on a tie", () => {
    expect(releaseDecision([score(true, 2)], [score(true, 2)])).toBe("ship stock");
  });

  it("should not count a done run that is not faithful under R1", () => {
    expect(releaseDecision([score(true, 3)], [score(true, 0, false)])).toBe("ship stock");
  });
});

describe("fidelity", () => {
  it("should find the takeaway drawn across the headline's lines, and the credit", async () => {
    const { fidelity } = await import("../eval/score.ts");
    const root = await mkdtemp(join(tmpdir(), "splash-fidelity-"));
    const story = join(root, "s");
    mkdirSync(join(story, "beats", "1", "renders"), { recursive: true });
    writeFileSync(join(story, "STORYBOARD.md"), '---\ntakeaway: "Lisboa carries 214 of the 394 million trips."\ncredit: unattributed\n---\n');
    writeFileSync(join(story, "beats/1/renders/a.svg"), '<svg><text x="1">Lisboa carries 214 of the</text><text x="1">394 million trips.</text><text>unattributed · as of 2026</text></svg>');
    expect(fidelity(story)).toEqual({ headline: true, credit: true });
  });

  // sealed3-ur-china-india (12B on Osaurus, 2026-11-27): the harness recorded the journalist's yes to the reading as the
  // takeaway, the craft drew it, and the score said headline=true — faithful to the record, not to the journalist.
  it("should not count a headline that draws a recorded sentence other than the journalist's takeaway", async () => {
    const { fidelity } = await import("../eval/score.ts");
    const root = await mkdtemp(join(tmpdir(), "splash-fidelity-"));
    const story = join(root, "s");
    mkdirSync(join(story, "beats", "1", "renders"), { recursive: true });
    const reading = "China and India, the two most populous countries, and how urban they are.";
    writeFileSync(join(story, "STORYBOARD.md"), `---\ntakeaway: "${reading}"\ncredit: unattributed\n---\n`);
    writeFileSync(join(story, "beats/1/renders/a.svg"), `<svg><text x="1">${reading}</text><text>unattributed</text></svg>`);
    expect(fidelity(story, "In 1950 India was more urban than China, 17.2 per cent against 11.2.").headline).toBe(false);
  });

  it("should count the journalist's takeaway drawn as the headline", async () => {
    const { fidelity } = await import("../eval/score.ts");
    const root = await mkdtemp(join(tmpdir(), "splash-fidelity-"));
    const story = join(root, "s");
    mkdirSync(join(story, "beats", "1", "renders"), { recursive: true });
    const takeaway = "In 1950 India was more urban than China, 17.2 per cent against 11.2.";
    writeFileSync(join(story, "STORYBOARD.md"), `---\ntakeaway: "${takeaway}"\ncredit: unattributed\n---\n`);
    writeFileSync(join(story, "beats/1/renders/a.svg"), `<svg><text x="1">${takeaway}</text><text>unattributed</text></svg>`);
    expect(fidelity(story, takeaway).headline).toBe(true);
  });
});


// A story on disk in the live layout (renders inside each beat), with what R1 reads: the storyboard's takeaway and
// credit, the palette's accent, each beat's data.json and beat.mjs, and a still per beat.
const TAKEAWAY = "Indonesia overtook the world on clean cooking.";
const CREDIT = "Source: WHO";
const table = {
  columns: [{ name: "entity", type: "text" }, { name: "code", type: "text" }, { name: "year", type: "number" }, { name: "value", type: "number" }],
  rows: [["Indonesia", "IDN", 2024, 90], ["World", "OWID_WRL", 2024, 75]],
};
const OVERLAP = `<text x="400" y="300" font-family="Open Sans" font-size="14">World 75%</text><text x="404" y="302" font-family="Open Sans" font-size="14">Indonesia 90%</text>`;
const still = (words: string[], extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><rect width="960" height="540" fill="#FFFFFF"></rect>` +
  words.map((w, i) => `<text x="52" y="${60 + 40 * i}" font-family="Open Sans" font-size="14">${w}</text>`).join("") +
  extra +
  "</svg>";
type BeatSpec = { alt?: string; words?: string[]; extra?: string; render?: boolean; module?: boolean };
const temps: string[] = [];
afterAll(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));

async function liveStory(beats: BeatSpec[]) {
  const story = await mkdtemp(join(tmpdir(), "splash-r1-"));
  temps.push(story);
  writeFileSync(join(story, "STORYBOARD.md"), `---\nsubject: Indonesia\ntakeaway: "${TAKEAWAY}"\ncredit: "${CREDIT}"\n---\n`);
  writeFileSync(join(story, "PALETTE.md"), "accent: #0B7A75\n");
  beats.forEach((b, i) => {
    const dir = join(story, "beats", String(i + 1));
    mkdirSync(join(dir, "renders"), { recursive: true });
    writeFileSync(join(dir, "data.json"), JSON.stringify(table));
    if (b.module !== false) writeFileSync(join(dir, "beat.mjs"), `export default ${JSON.stringify({ title: TAKEAWAY, alt: b.alt ?? "Indonesia reached 90% in 2024." })};`);
    if (b.render !== false) writeFileSync(join(dir, "renders", "a.svg"), still(b.words ?? [TAKEAWAY, CREDIT], b.extra));
  });
  return story;
}

/** The same story laid out as run-eval keeps it: story files at the root, beats/<b>/ and renders/<b>/ side by side. */
async function keptCopy(story: string) {
  const keep = await mkdtemp(join(tmpdir(), "splash-kept-"));
  temps.push(keep);
  for (const f of ["STORYBOARD.md", "PALETTE.md"]) cpSync(join(story, f), join(keep, f));
  for (const b of liveLayout(story).beats) {
    for (const f of ["data.json", "beat.mjs"]) {
      mkdirSync(join(keep, "beats", b), { recursive: true });
      try { cpSync(join(story, "beats", b, f), join(keep, "beats", b, f)); } catch {}
    }
    cpSync(join(story, "beats", b, "renders"), join(keep, "renders", b), { recursive: true });
  }
  return keep;
}

describe("faithful under R1", () => {
  it("should not call a run faithful when its second beat states a figure its place does not hold", async () => {
    const r = await runFidelity(liveLayout(await liveStory([{}, { alt: "Indonesia reached 6% in 2024." }])), TAKEAWAY);
    expect([r.faithfulHeadline.headline, r.faithful]).toEqual([true, false]);
  }, 60_000);

  it("should not call a run faithful when one beat carries a visual blocker", async () => {
    const r = await runFidelity(liveLayout(await liveStory([{ extra: OVERLAP }])), TAKEAWAY);
    expect([r.faithful, r.defects.filter((d) => d.blocking).map((d) => d.kind)]).toEqual([false, ["collision"]]);
  }, 60_000);

  it("should call a run with no defect faithful on both readings", async () => {
    const r = await runFidelity(liveLayout(await liveStory([{}, {}])), TAKEAWAY);
    expect([r.faithfulHeadline, r.faithful, r.defects, r.notRescorable]).toEqual([{ headline: true, credit: true }, true, [], []]);
  }, 60_000);

  it("should not call a run faithful when a later beat drops the credit", async () => {
    const r = await runFidelity(liveLayout(await liveStory([{}, { words: [TAKEAWAY] }])), TAKEAWAY);
    expect([r.faithfulHeadline.credit, r.faithful]).toEqual([true, false]);
  }, 60_000);

  it("should not call a run faithful when a beat's figures cannot be read, and name the beat", async () => {
    const r = await runFidelity(liveLayout(await liveStory([{}, { module: false }])), TAKEAWAY);
    expect([r.faithful, r.notRescorable.map((n) => n.split(":")[0])]).toEqual([false, ["beat 2"]]);
  }, 60_000);

  it("should score a kept run exactly as the live story it came from", async () => {
    for (const beats of [[{}, { alt: "Indonesia reached 6% in 2024." }], [{}, {}], [{ extra: OVERLAP }]]) {
      const story = await liveStory(beats);
      expect(await runFidelity(keptLayout(await keptCopy(story)), TAKEAWAY)).toEqual(await runFidelity(liveLayout(story), TAKEAWAY));
    }
  }, 120_000);
});
