// The guards' control set (realignment plan 1.4, Tom REMI §4 "test checkers on true claims"): correct work, run
// through the current guards, must pass. The correct work is the gold harvest — kept runs whose render passed every
// guard, said the headline figure, needed no repair and no fallback, and re-rendered clean under today's kits. Two
// checks per gold run:
// - its final beat.mjs, written whole into a fresh beat through the craft session's write_file;
// - its STORYBOARD.md, through the same storyboard check the driver closes Gate 2 with.
// A refusal here is a guard that refuses correct work: fix it or remove it.
//
//   bun harness-pi/eval/guard-control.ts [--gold MANIFEST]

import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
  checkStoryboard,
  parseStoryboard,
} from "../../skills/splash/scripts/gate-contract.mjs";
import { beatTools, MAX_WRITE } from "../src/tools/fs.ts";
import { gapsForModel } from "../src/tools/storyboard.ts";

const i = process.argv.indexOf("--gold");
const manifest =
  i > 0
    ? process.argv[i + 1]
    : join(homedir(), ".splash-harness/gold/2026-11-20/gold-manifest.jsonl");
const runs = [
  ...new Set(
    readFileSync(manifest, "utf8")
      .split("\n")
      .filter(Boolean)
      .map(
        (l) =>
          (JSON.parse(l).roots as string[]).find((r) =>
            r.includes("/kept-runs/"),
          ) ?? "",
      ),
  ),
].filter(Boolean);

const refused = new Map<string, string[]>();
const note = (guard: string, run: string) =>
  refused.set(guard, [...(refused.get(guard) ?? []), run]);
let beats = 0;
let boards = 0;
let overWrite = 0;
for (const run of runs) {
  const name = run.split("/").pop() ?? run;
  const beat = join(run, "beats", "1", "beat.mjs");
  if (existsSync(beat)) {
    beats++;
    const root = realpathSync(mkdtempSync(join(tmpdir(), "splash-control-")));
    const storyDir = join(root, "stories", "s");
    mkdirSync(join(storyDir, "beats", "1"), { recursive: true });
    if (existsSync(join(run, "beats", "1", "data.json")))
      cpSync(
        join(run, "beats", "1", "data.json"),
        join(storyDir, "beats", "1", "data.json"),
      );
    const content = readFileSync(beat, "utf8");
    if (content.length > MAX_WRITE) overWrite++;
    try {
      await (beatTools({ root, storyDir }, "1").writeFile as any).execute("1", {
        content,
      });
    } catch (e) {
      note(`write_file: ${(e as Error).message.slice(0, 90)}`, name);
    }
    rmSync(root, { recursive: true, force: true });
  }
  const sb = join(run, "STORYBOARD.md");
  if (existsSync(sb)) {
    boards++;
    for (const gap of gapsForModel(
      checkStoryboard(parseStoryboard(readFileSync(sb, "utf8")).meta),
    ))
      note(`storyboard: ${gap.slice(0, 90)}`, name);
  }
}
console.log(
  `${runs.length} gold runs: ${beats} beat.mjs written whole, ${boards} storyboards checked; ${overWrite} gold beats exceed MAX_WRITE (${MAX_WRITE}), so once a beat exists they can only arrive by edits`,
);
if (!refused.size) console.log("no guard refused correct work");
for (const [g, rs] of refused)
  console.log(`${String(rs.length).padStart(4)}  ${g}  e.g. ${rs[0]}`);
