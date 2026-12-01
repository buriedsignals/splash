// The evaluation matrix (U9/U13): each story run end to end with the scripted journalist through the
// production CLI, scored from what it left on disk, one JSON line per run. The run root is removed
// afterwards (disk is tight); its sessions and final render are kept for failure analysis and data.
// Every arm uses the same journalist (classifier on the local server) and the same decoding as
// declared in its models file, so arms differ only by the model.
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { ARMS, routeOf } from "../src/pi.ts";
import { createRunRoot, stageStory } from "../src/run-root.ts";
import { mapKeyMissing } from "../src/tools/run.ts";
import { runVersions } from "./osaurus-versions.ts";
import { scoreRun } from "./score.ts";

const CHECKOUT = resolve(import.meta.dirname, "..", "..");
const KEPT = join(homedir(), ".splash-harness", "kept-runs");

export const LEGS = ["craft", "designer", "deliver"] as const;

/**
 * A kept run's state laid into a freshly staged story, up to the leg measured (plan U1, SPLASH_SEED_FROM):
 * craft takes the storyboard files only — the analyst rebuilds data.json from the staged source in under a second;
 * designer also takes the crafted beat.mjs, data.json and renders (whereIs then names the designer next, measured
 * 2026-11-13 on gx-bullet static); deliver also takes the beat's OUTPUT-REVIEW.json.
 */
export function layIn(seed: string, storyDir: string, from: string) {
  if (!(LEGS as readonly string[]).includes(from))
    throw new Error(`SPLASH_SEED_FROM: "${from}" is not a leg a kept run can seed; one of: ${LEGS.join(", ")}`);
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md", "SUBJECTS.md"])
    if (existsSync(join(seed, f))) cpSync(join(seed, f), join(storyDir, f));
  if (from === "craft") return;
  const beats = join(seed, "beats");
  for (const beat of existsSync(beats) ? readdirSync(beats) : []) {
    const to = join(storyDir, "beats", beat);
    mkdirSync(to, { recursive: true });
    // gestures.json (record_gestures) is drawn over beat.mjs's own gestures: without it the beat is not the one rendered.
    const files = from === "deliver" ? ["beat.mjs", "data.json", "gestures.json", "OUTPUT-REVIEW.json"] : ["beat.mjs", "data.json", "gestures.json"];
    for (const f of files) {
      if (existsSync(join(beats, beat, f))) cpSync(join(beats, beat, f), join(to, f));
      else if (f === "OUTPUT-REVIEW.json")
        throw new Error(`SPLASH_SEED_FROM: deliver needs beats/${beat}/OUTPUT-REVIEW.json in ${seed}; seed from a run the designer approved, or from designer`);
    }
    if (existsSync(join(seed, "renders", beat))) cpSync(join(seed, "renders", beat), join(to, "renders"), { recursive: true });
    // Without BRIEF.md where.mjs has no plan binding and refuses every approval; kept runs before 2026-11-15 never kept it,
    // so lay in the binding the driver's craft step writes.
    if (existsSync(join(beats, beat, "BRIEF.md"))) cpSync(join(beats, beat, "BRIEF.md"), join(to, "BRIEF.md"));
    else writeFileSync(join(to, "BRIEF.md"), `---\nplanVersion: 1\nfindingIds: [slot-${beat}]\n---\n\n# Beat ${beat}\n`);
  }
}

/** The sibling modules a beat.mjs imports by a relative path, e.g. `./countries.mjs`. */
export function localImports(module: string): string[] {
  if (!existsSync(module)) return [];
  const text = readFileSync(module, "utf8");
  return [...new Set([...text.matchAll(/\bfrom\s+["']\.\/([\w.-]+\.m?js)["']/g)].map((m) => m[1]))];
}

/** A stop to run-eval stops its run: an orphaned cli.ts kept talking to the server, and its turns had the next run's
 * classifier calls cancelled (sealed2-fr-europe-lowest runs 6 and 7, Osaurus, 2026-11-25). */
export function forwardStop(child: { kill(signal?: number | NodeJS.Signals): void }) {
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const)
    process.on(signal, () => {
      child.kill(signal);
      process.exit(128 + (signal === "SIGINT" ? 2 : signal === "SIGHUP" ? 1 : 15));
    });
}

/**
 * @param seed a kept run whose storyboard to start from: its STORYBOARD.md, PALETTE.md, DIRECTION.md and beat data.json
 *             are laid into a freshly staged story, so the driver resumes at craft. The storyboard is most of a run's
 *             wall clock and none of a craft kit's measurement; a seeded run measures the kit in about a third of it.
 */
export async function evaluate(story: string, arm: string, out: string, variant = "", seed = "") {
  const tag = `${story}${variant ? `-${variant}` : ""}${seed ? "-seeded" : ""}-${arm}-${Date.now()}`;
  const root = join(homedir(), ".splash-harness", "runs", tag);
  // SPLASH_SHEET_DIR: sheets kept outside the tree, e.g. a craft-only sheet completed with the delivery answers.
  const sheet = join(process.env.SPLASH_SHEET_DIR ?? join(CHECKOUT, "harness-pi", "eval", "sheets"), `${story}${variant ? `.${variant}` : ""}.json`);
  const t0 = Date.now();
  // Osaurus runs record the app and weights they measured; a run past the pin is not comparable with the baseline.
  const pinned = runVersions(ARMS[arm]?.id, routeOf(arm));
  if (pinned?.drift.length) console.error(`[run-eval] versions moved since serve/osaurus.pin.json: ${pinned.drift.join("; ")}`);
  if (seed) {
    await createRunRoot({ checkout: CHECKOUT, dir: root });
    await stageStory({ root, checkout: CHECKOUT, slug: story });
    layIn(seed, join(root, "stories", story), process.env.SPLASH_SEED_FROM ?? "craft");
  }
  const child = Bun.spawn(
    [
      "bun",
      join(CHECKOUT, "harness-pi/src/cli.ts"),
      "run",
      "--slug",
      story,
      "--root",
      root,
      "--journalist",
      `scripted:${sheet}`,
      "--model",
      arm,
    ],
    // env is passed explicitly: a child spawned without it does not see variables a caller set in process.env
    // (seed-matrix sets SPLASH_STOP_AFTER_CRAFT that way). The run's own log, live: a phase that stalls is visible while it happens, not at the end.
    { stdout: "pipe", stderr: Bun.file(join(homedir(), ".splash-harness", "runs", `${tag}.log`)), env: { ...process.env } },
  );
  // A cap per run (SPLASH_RUN_CAP_MIN, measurement only): a run stuck in a refusal loop is a failed run, and one
  // 40-minute stall once held up a whole batch.
  forwardStop(child);
  const cap = Number(process.env.SPLASH_RUN_CAP_MIN ?? 0);
  const timer = cap > 0 ? setTimeout(() => child.kill(), cap * 60_000) : undefined;
  const report = await new Response(child.stdout).text();
  await child.exited;
  clearTimeout(timer);
  const score = await scoreRun(root, story, sheet);
  const keep = join(KEPT, tag);
  mkdirSync(keep, { recursive: true });
  if (existsSync(join(root, ".splash-harness")))
    cpSync(join(root, ".splash-harness"), keep, { recursive: true });
  const beats = join(root, "stories", story, "beats");
  if (existsSync(beats))
    for (const beat of readdirSync(beats).filter((b) => !b.startsWith("."))) {
      if (existsSync(join(beats, beat, "renders")))
        cpSync(join(beats, beat, "renders"), join(keep, "renders", beat), {
          recursive: true,
        });
      // What the model wrote and what it read, so a craft can be replayed against a changed kit; gestures.json is
      // what record_gestures wrote, drawn over beat.mjs's own gestures.
      // Plus the kit modules beat.mjs imports (countries.mjs): without them a kept beat cannot be re-read (plan U4).
      for (const f of ["beat.mjs", "data.json", "gestures.json", "BRIEF.md", "OUTPUT-REVIEW.json", ...localImports(join(beats, beat, "beat.mjs"))])
        if (existsSync(join(beats, beat, f))) {
          mkdirSync(join(keep, "beats", beat), { recursive: true });
          cpSync(join(beats, beat, f), join(keep, "beats", beat, f));
        }
    }
  for (const f of ["STORYBOARD.md", "PALETTE.md", "DIRECTION.md", "SUBJECTS.md"])
    if (existsSync(join(root, "stories", story, f)))
      cpSync(join(root, "stories", story, f), join(keep, f));
  // What delivery materialised, so step 3 can inspect the delivered form against data.json after the run root is gone.
  if (existsSync(join(root, "stories", story, "export")))
    cpSync(join(root, "stories", story, "export"), join(keep, "export"), { recursive: true });
  rmSync(root, { recursive: true, force: true });
  const line = {
    arm,
    route: routeOf(arm),
    ...(pinned ? { osaurus: pinned } : {}),
    tag,
    wallSeconds: Math.round((Date.now() - t0) / 1000),
    report: report.trim().slice(0, 400),
    ...score,
    failures: score.failures.length,
    failurePoints: score.failures,
  };
  appendFileSync(out, `${JSON.stringify(line)}\n`);
  return line;
}

if (import.meta.main) {
  const noKey = mapKeyMissing(process.env);
  if (noKey) {
    console.error(noKey);
    process.exit(2);
  }
  const args = process.argv.slice(2);
  const flag = (name: string, fallback?: string) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? fallback : args[i + 1];
  };
  const stories = (flag("stories") ?? "").split(",").filter(Boolean);
  const arm = flag("arm", "stock")!;
  const times = Number(flag("times", "1"));
  const variant = flag("variant", "")!;
  // Seeded runs: --seeds a,b (kept-run directories, one per story in --stories, same order).
  const seeds = (flag("seeds") ?? "").split(",").filter(Boolean);
  if (!stories.length || arm.startsWith("teacher")) {
    console.error(
      "usage: bun harness-pi/eval/run-eval.ts --stories a,b [--arm stock] [--times 1]  (teacher runs go through eval/teacher.ts, which is spend-gated)",
    );
    process.exit(2);
  }
  const out = join(
    CHECKOUT,
    "harness-pi",
    "eval",
    "results",
    `${new Date().toISOString().slice(0, 10)}-${arm}.jsonl`,
  );
  mkdirSync(join(CHECKOUT, "harness-pi", "eval", "results"), {
    recursive: true,
  });
  for (let n = 0; n < times; n++)
    for (const [k, story] of stories.entries()) {
      const r = await evaluate(story, arm, out, variant, seeds[k] ?? "");
      console.log(
        `${story} ${arm}: ${r.phase} completed=${r.completed} headline=${r.faithfulHeadline.headline} faithful=${r.faithful} defects=${r.defects.filter((d) => d.blocking).length} refusals=${r.gateRefusals} turns=${r.turns} ${r.wallSeconds}s ${JSON.stringify(r.phaseSeconds)}`,
      );
    }
}
