import { beforeEach, describe, expect, it } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claimBlock, contractText, craftKit, recordFallback, restoreGestureBeat, unwrittenBeat, craftBriefing, craftReads, exampleStrip } from "../src/craft-kit.ts";

let craft: string;
let beatDir: string;

beforeEach(() => {
  craft = mkdtempSync(join(tmpdir(), "splash-craft-"));
  for (const k of ["bar-and-column", "bar-and-column.gestures"]) {
    mkdirSync(join(craft, "video", k), { recursive: true });
    writeFileSync(join(craft, "video", k, "render-beat.mjs"), "");
  }
  beatDir = mkdtempSync(join(tmpdir(), "splash-beat-"));
});

describe("craft kit choice", () => {
  it("should offer the gesture kit first", () => {
    expect(craftKit(beatDir, "Bar and column", "video", { craft }).kit).toBe(
      join(craft, "video", "bar-and-column.gestures"),
    );
  });

  it("should record a fallback, remove the gesture beat.mjs, and name both kits", () => {
    writeFileSync(
      join(beatDir, "beat.mjs"),
      "export default { gestures: [] };",
    );
    const gestureKit = join(craft, "video", "bar-and-column.gestures");
    const next = recordFallback(beatDir, "Bar and column", "video", {
      craft,
      from: gestureKit,
      refusal: "gestures: a video takes exactly three gestures",
    });
    expect(existsSync(join(beatDir, "beat.mjs"))).toBe(false);
    expect(next).toBe(join(craft, "video", "bar-and-column"));
    const marker = JSON.parse(
      readFileSync(join(beatDir, ".harness", "fallback.json"), "utf8"),
    );
    expect(marker.from).toBe(gestureKit);
    expect(marker.refusal).toMatch(/three gestures/);
  });

  it("should use the per-type kit on re-entry once the fallback marker is written", () => {
    recordFallback(beatDir, "Bar and column", "video", {
      craft,
      from: join(craft, "video", "bar-and-column.gestures"),
      refusal: "x",
    });
    expect(craftKit(beatDir, "Bar and column", "video", { craft }).kit).toBe(
      join(craft, "video", "bar-and-column"),
    );
  });

  it("should not fall back when fallback is disabled for a measurement run", () => {
    const choice = craftKit(beatDir, "Bar and column", "video", {
      craft,
      fallback: false,
    });
    expect(choice.fallbackAllowed).toBe(false);
  });
});

// sealed-cm-africa-gap, Qwen (2026-11-23): the gesture beat ran and was refused on a figure; the fallback moved to
// scrolly/line, whose fixed rise-peak-fall choreography refused a falling series 17 times, and the run ended with
// nothing where the gesture kit's own repair would have drawn the line.
describe("a fallback that fails too", () => {
  const gestureKit = () => join(craft, "video", "bar-and-column.gestures");
  const fallBack = () => {
    writeFileSync(join(beatDir, "beat.mjs"), "export default { gestures: [1] };");
    writeFileSync(join(beatDir, "gestures.json"), "[1]");
    recordFallback(beatDir, "Bar and column", "video", { craft, from: gestureKit(), refusal: "x" });
    writeFileSync(join(beatDir, "beat.mjs"), "export default { perType: true };");
  };

  it("should put the gesture beat.mjs back", () => {
    fallBack();
    restoreGestureBeat(beatDir);
    expect(readFileSync(join(beatDir, "beat.mjs"), "utf8")).toBe("export default { gestures: [1] };");
  });

  it("should put the gesture list back", () => {
    fallBack();
    restoreGestureBeat(beatDir);
    expect(readFileSync(join(beatDir, "gestures.json"), "utf8")).toBe("[1]");
  });

  it("should name the gesture kit to render it with", () => {
    fallBack();
    expect(restoreGestureBeat(beatDir)).toBe(gestureKit());
  });

  it("should craft on the gesture kit afterwards, without falling back again", () => {
    fallBack();
    restoreGestureBeat(beatDir);
    const choice = craftKit(beatDir, "Bar and column", "video", { craft });
    expect([choice.kit, choice.fallbackAllowed]).toEqual([gestureKit(), false]);
  });

  it("should restore nothing when no gesture beat was kept", () => {
    recordFallback(beatDir, "Bar and column", "video", { craft, from: gestureKit(), refusal: "x" });
    expect(restoreGestureBeat(beatDir)).toBeNull();
  });
});

describe("claim block", () => {
  it("should carry China's subject and comparison when no claim fields are recorded", () => {
    const block = claimBlock({
      claimShape: "none",
      subject: "The subject is China, the country the article opens on.",
      comparison:
        "The next five emitters together: the United States, India, Russia, Japan and Indonesia.",
    });
    expect(block).toMatch(/China/);
    expect(block).toMatch(/United States, India, Russia, Japan and Indonesia/);
  });

  it("should carry the recorded claim entity and comparison first when they exist", () => {
    expect(
      claimBlock({
        claimEntity: "Sul",
        claimVersus: "Centro",
        subject: "the rate",
      }),
    ).toMatch(/Sul.*Centro/);
  });

  it("should name the recorded ratio as the measure to draw", () => {
    expect(claimBlock({ claimRatio: "beds / people" })).toMatch(/beds divided by people/);
  });
});

describe("gesture contract", () => {
  it("should fill the admissible gestures into a kit contract's placeholder", async () => {
    const kit = join(craft, "video", "bar-and-column.gestures");
    writeFileSync(join(kit, "CONTRACT.md"), "| do | meaning |\n|---|---|\n{{GESTURES}}\n");
    const text = await contractText(kit, "video");
    expect(text).not.toMatch(/\{\{GESTURES\}\}/);
    expect(text).toMatch(/\| `bracket` \|/);
  });
});

// gx-proportional-symbol static (Qwen3.5-9B, 2026-11-13): "`beat.example.mjs` (in the folder)" was read as the proof/
// folder; sixteen turns of reads there, and the beat was never written.
describe("contract text", () => {
  const real = join(import.meta.dirname, "..", "craft", "static", "proportional-symbol-symbol-bubble-map.gestures");
  it("should name the worked example by its path in the beat's folder", async () => {
    expect(await contractText(real, "static", { beat: "1" })).toContain("`beats/1/beat.example.mjs`");
  });

  // gx-proportional-symbol web (q4): the per-type kit's CONTRACT.md named proof/web-proportional-symbol-europe-capacity,
  // and thirteen of sixteen calls tried to read it before beat.mjs was written.
  it("should name no proof/ folder the story does not hold", async () => {
    const web = join(import.meta.dirname, "..", "craft", "web", "proportional-symbol-symbol-bubble-map");
    expect(await contractText(web, "web", { beat: "1" })).not.toMatch(/proof\//);
  });

  it("should leave no folder unnamed", async () => {
    expect(await contractText(real, "static", { beat: "1" })).not.toMatch(/in the folder/);
  });
});

describe("an unwritten beat", () => {
  it("should name the worked example in the beat's folder as the next read", () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.example.mjs"), "");
    writeFileSync(join(dir, "data.json"), "{}");
    expect(unwrittenBeat(dir, "1")).toMatch(/holds: beat\.example\.mjs, data\.json\. Next: read beats\/1\/beat\.example\.mjs .*write beats\/1\/beat\.mjs with write_file/);
  });
  it("should leave the shared helpers out of the files it names", () => {
    const beatDir = mkdtempSync(join(tmpdir(), "unwritten-"));
    for (const f of ["data.json", "beat.example.mjs", "guards.mjs", "GesturePositionWeb.tsx"]) writeFileSync(join(beatDir, f), "");
    expect(unwrittenBeat(beatDir, "1")).toContain("holds: beat.example.mjs, data.json. Next");
  });
});

describe("the craft briefing", () => {
  it("should carry the worked example and ask for the write first", () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.example.mjs"), "export default { title: \"x\" };\n");
    expect(craftBriefing(dir, "1")).toMatch(/```js\nexport default \{ title: "x" \};\n```\nYour first call is write_file of beats\/1\/beat\.mjs/);
  });

  // sealed2-fr-europe-lowest run 10 (Qwen3.5-9B on Osaurus, 2026-11-25): told "no gestures and no check()", it was shown an
  // example with both, and read files for sixteen turns without writing the beat.
  const EXAMPLE = [
    "// The map and the classes are the kit's; the staging is the",
    "// `gestures` list. Every number is computed.",
    "const above = [1, 2];",
    "export default {",
    "  rows,",
    "  // THE STAGING, in story order.",
    "  gestures: [",
    "    { do: \"filter\", marks: above.map((r) => r.key), note: `${above.length} pays [a] {b}` },",
    "    { do: \"name\", mark: \"ALB\", note: \"Albanie \\\" ] }\" },",
    "    { do: \"filter\", marks: [], note: `${above.map((r) => `${r} ]`).join(\", \")}` },",
    "  ],",
    "  unit: \"%\",",
    "  check() {",
    "    if (above.length !== 7) throw new Error(`seven, not ${above.length} }`);",
    "  },",
    "  source: \"Ember\",",
    "};",
  ].join("\n");
  const briefed = (strip: { gestures?: boolean; check?: boolean }) => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.example.mjs"), `${EXAMPLE}\n`);
    return craftBriefing(dir, "1", strip);
  };
  it("should show no gestures list in the example when the staging is recorded with record_gestures", () => {
    expect(briefed({ gestures: true, check: true })).not.toMatch(/gestures: \[|do: "filter"|THE STAGING|`gestures`\s+list/);
  });
  it("should show no check() in the example when the kit computes the check", () => {
    expect(briefed({ check: true })).not.toMatch(/check\(\)|seven, not/);
  });
  it("should keep the rest of the example around what it drops", () => {
    expect(briefed({ gestures: true, check: true })).toMatch(/  rows,\n  unit: "%",\n  source: "Ember",\n\};/);
  });
  it("should strip the gestures and the check from a static gesture beat's example", () => {
    expect(exampleStrip(true, "static")).toEqual({ gestures: true, check: true });
  });
  it("should strip only the check from a web, video or scrolly gesture beat's example", () => {
    expect(["web", "video", "scrolly"].map((f) => exampleStrip(true, f))).toEqual(Array(3).fill({ gestures: false, check: true }));
  });
  it("should strip nothing from a per-type kit's example", () => {
    expect(exampleStrip(false, "static")).toEqual({ gestures: false, check: false });
  });
  it("should keep the gestures list when the staging is inline", () => {
    expect(briefed({ check: true })).toMatch(/do: "filter"/);
  });
});

// gx-proportional-symbol video (Qwen3.5-9B, 2026-11-13): the example was in the first message, yet it read it again and
// spent three attempts listing proof/ paths the example's header comment named; beat.mjs was never written.
describe("the craft reads", () => {
  it("should name no proof/ path in the briefing", () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.example.mjs"), "// beat.mjs for the worked example proof/static-x-y — z\nexport default {};\n");
    expect(craftBriefing(dir, "1")).not.toMatch(/proof\//);
  });

  it("should answer a read under proof/ with the write it is waiting for", () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    const reply = craftReads(dir, "1").answered.find((a) => a.match.test("stories/s/proof/static-x/beat.mjs"))?.reply;
    expect(reply).toMatch(/write_file of beats\/1\/beat\.mjs/);
  });

  it("should answer a read of the worked example it was already given", () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    expect(craftReads(dir, "1").answered.some((a) => a.match.test("beats/1/beat.example.mjs"))).toBe(true);
  });

  // gx-proportional-symbol web (Qwen3.5-9B, q5): the first read was the run's CONTRACT.md, whose raw text still named
  // the proof/ folder the system prompt had scrubbed; sixteen turns of reads followed and nothing was written.
  it("should answer a read of CONTRACT.md it was already given", () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    expect(craftReads(dir, "1").answered.find((a) => a.match.test("/runs/x/CONTRACT.md"))?.reply).toMatch(/write_file of beats\/1\/beat\.mjs/);
  });

  it("should send an unchanged reread to the edit and the render once beat.mjs exists", async () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.mjs"), "export default {};");
    expect(await craftReads(dir, "1").noRereads()).toMatch(/render_beat/);
  });

  // gx-locator scrolly (Gemma 12B, mvg93, 2026-11-19): beat.mjs written, never rendered, then three reads of data.json,
  // each answered "edit where the last refusal points" — there was no refusal — until the craft stopped on the same failure.
  it("should send a reread to render_beat when beat.mjs is written and nothing has rendered it yet", async () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.mjs"), "export default {};");
    expect(await craftReads(dir, "1", undefined, () => false).noRereads()).not.toMatch(/refusal/);
  });

  // gx-proportional-symbol static (Qwen3.5-9B, 2026-11-13): the beat rendered and was looked at, then twelve turns of
  // reads, each answered "edit where the last refusal points", until the craft stopped on no new record.
  it("should send a reread to DONE once the beat's render is newer than beat.mjs", async () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-"));
    writeFileSync(join(dir, "beat.mjs"), "export default {};");
    mkdirSync(join(dir, "renders"));
    writeFileSync(join(dir, "renders", "x.png"), "");
    utimesSync(join(dir, "beat.mjs"), new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
    expect(await craftReads(dir, "1").noRereads()).toMatch(/renders .*reply DONE/);
  });
});
