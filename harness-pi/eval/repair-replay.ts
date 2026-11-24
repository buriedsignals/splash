// Teacher repairs on student states (realignment phase 4 rows, t1t9 tune target): every kept student craft session that
// hit a refused render_beat is rebuilt as it stood at that refusal — a fresh run root, the same story, today's kit, the
// student's own accepted writes and edits replayed through today's tools — and handed to the teacher, which continues
// the same session until a render passes or the cap. Free: one local model, nothing paid.
// A case whose rebuilt beat now renders is skipped (the harness already fixed it); sealed and held-out stories never yield rows.
// Usage: bun eval/repair-replay.ts --since 2026-11-14 --limit 10 [--model osaurus-26b] [--calls 12] [--out <jsonl>]
import { idleRender } from "./idle-render.ts";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import {
  contractText,
  craftKit,
  craftReads,
  kitGestures,
} from "../src/craft-kit.ts";
import { PROFILES } from "../src/profiles.ts";
import { createRunRoot, stageStory } from "../src/run-root.ts";
import { openSession, sessionDir } from "../src/sessions.ts";
import { ARMS } from "../src/pi.ts";
import { cappedTurn } from "../src/conversation.ts";
import { mapKeyMissing } from "../src/tools/run.ts";
import { gestureTools } from "../src/tools/gestures.ts";
import { beatTools, fsTools } from "../src/tools/fs.ts";
import { lookTool } from "../src/tools/look.ts";
import { runTools } from "../src/tools/run.ts";
import { layIn } from "./run-eval.ts";

const CHECKOUT = resolve(import.meta.dir, "..", "..");
const KEPT = join(homedir(), ".splash-harness", "kept-runs");
// --retries: how many empty turns (a tool call the server could not parse) to drop and ask again; default 3.
const r = process.argv.indexOf("--retries");
const MAX_RETRIES = r > 0 ? Number(process.argv[r + 1]) : 3;
const STUDENTS = /-(osaurus|osaurus-qwen)-(\d{13})$/;

type Entry = { type: string; message?: any; cwd?: string };
export interface Case {
  run: string;
  story: string;
  beat: string;
  file: string;
  refusal: number;
}

const walk = (d: string): string[] =>
  existsSync(d)
    ? readdirSync(d).flatMap((f) => {
        const p = join(d, f);
        return statSync(p).isDirectory()
          ? walk(p)
          : p.endsWith(".jsonl")
            ? [p]
            : [];
      })
    : [];
const lines = (f: string) => readFileSync(f, "utf8").trim().split("\n");
const parse = (l: string): Entry | undefined => {
  try {
    return JSON.parse(l);
  } catch {
    return undefined;
  }
};

/** The first refused render_beat of each student craft session since `since`, outside the sealed and held-out stories. */
export function findCases(since: number, root = KEPT): Case[] {
  const sealed = JSON.parse(
    readFileSync(join(CHECKOUT, "training", "sealed.json"), "utf8"),
  ).stories as string[];
  const heldout = JSON.parse(
    readFileSync(join(CHECKOUT, "training", "heldout.json"), "utf8"),
  ) as string[];
  const out: Case[] = [];
  for (const run of readdirSync(root).sort()) {
    const m = run.match(STUDENTS);
    if (!m || Number(m[2]) < since) continue;
    for (const file of walk(join(root, run, "sessions")).filter((p) =>
      p.includes("/skill-chart-beat/"),
    )) {
      const story = file.split("/sessions/")[1].split("/")[0];
      if (sealed.includes(story) || heldout.includes(story)) continue;
      const beat = basename(dirname(file)).split("-")[0];
      const refusal = lines(file).findIndex((l) => {
        const e = parse(l);
        return (
          e?.message?.role === "toolResult" &&
          e.message.toolName === "render_beat" &&
          e.message.isError
        );
      });
      if (refusal > 0) out.push({ run, story, beat, file, refusal });
    }
  }
  return out;
}

const text = (r: any) =>
  (r?.content ?? []).map((c: any) => c.text ?? "").join("\n");

async function replay(
  c: Case,
  modelId: string,
  maxCalls: number,
  outDir: string,
) {
  const all = lines(c.file);
  const entries = all.map(parse);
  const oldRoot = entries.find((e) => e?.type === "session")?.cwd;
  const prompt = text(
    entries.find((e) => e?.message?.role === "user")?.message,
  );
  const m = prompt.match(/is a (\w+) "([^"]+)"/);
  if (!oldRoot || !m) return { status: "unreadable" };
  // optiq serve's image path drops the tool definitions and closes the stream unprompted (dot density,
  // 2026-11-21); a session holding a looked-at image waits for a runner whose image path works. --images: the
  // Osaurus app's does (image plus tool call answered by the 12B and Qwen, 2026-11-24).
  if (!process.argv.includes("--images") && all.slice(0, c.refusal).some((l) => l.includes('"type":"image"')))
    return { status: "skipped-image" };
  const [, format, chosen] = m;
  const root = join(
    homedir(),
    ".splash-harness",
    "runs",
    `replay-${c.story}-${Date.now()}`,
  );
  await createRunRoot({ checkout: CHECKOUT, dir: root });
  await stageStory({ root, checkout: CHECKOUT, slug: c.story });
  const storyDir = join(root, "stories", c.story);
  layIn(join(KEPT, c.run), storyDir, "craft");
  const beatDir = join(storyDir, "beats", c.beat);
  // The driver writes data.json and BRIEF.md before craft starts; the replay skips the driver, so take them from the kept run.
  mkdirSync(beatDir, { recursive: true });
  for (const f of ["data.json", "BRIEF.md"]) {
    const from = join(KEPT, c.run, "beats", c.beat, f);
    if (existsSync(from)) cpSync(from, join(beatDir, f));
  }
  const choice = craftKit(beatDir, chosen, format);
  if (!choice.kit) return { status: "no-kit", root };
  mkdirSync(join(beatDir, ".harness"), { recursive: true });
  writeFileSync(join(beatDir, ".harness", "kit.txt"), `${choice.kit}\n`);
  for (const f of readdirSync(choice.kit))
    cpSync(join(choice.kit, f), join(beatDir, f));
  const shared = join(choice.kit, "..", "..", "_shared");
  for (const f of readdirSync(shared))
    cpSync(join(shared, f), join(beatDir, f));

  // The craft session's tools, wired as src/driver.ts wires them.
  const bases = { root, storyDir };
  const r = runTools(bases);
  const typedStaging = choice.gestures && format === "static";
  const staging = typedStaging
    ? gestureTools(bases, {
        beat: c.beat,
        format,
        gestures: (await kitGestures(choice.kit, format)).map((g) => g.do),
        render: async () => {
          try {
            return (
              (await (r.render.execute as any)("record", {
                beat: c.beat,
                format,
              })) as any
            ).content[0].text;
          } catch (e) {
            return String((e as Error).message);
          }
        },
      })
    : null;
  const idleRenders: string[] = [];
  let passed = false;
  let outside = false;
  // The second idle edit or write in a row renders through the same tool the model has (declared below).
  const bt = beatTools(bases, c.beat, {
    render: async () => {
      const v = await idleRender(() => (render.execute as any)("idle", { beat: c.beat, format }));
      idleRenders.push(v.passed ? "passed" : v.text.slice(-300));
      if (v.passed) passed = true;
      return v.text;
    },
  });
  const cf = fsTools({
    ...bases,
    ...craftReads(beatDir, c.beat, staging?.pending, () => true),
  });
  const render = staging
    ? ({
        ...r.render,
        execute: async (...a: any[]) => {
          try {
            const out = await (r.render.execute as any)(...a);
            staging.learn(out.content[0]?.text ?? "");
            return out;
          } catch (e) {
            staging.learn(String((e as Error).message));
            throw e;
          }
        },
      } as typeof r.render)
    : r.render;
  const tools: any[] = [
    cf.readFile,
    cf.listDir,
    bt.writeFile,
    bt.editFile,
    ...(staging ? [staging.recordGestures] : []),
    // --no-look: optiq serve closes the stream on any turn that carries an image (2026-11-21), so a look would end the
    // repair; the refusal text carries what the repair needs.
    ...(process.argv.includes("--no-look") ? [] : [lookTool(bases)]),
    render,
  ];
  const byName = new Map(tools.map((t) => [t.name, t]));

  // The student's accepted writes and edits up to the refusal, replayed through today's tools.
  const swap = (s: string) => s.split(oldRoot).join(root);
  // A beat crafted over several sessions (cartogram, 2026-11-21) starts its later ones on files an earlier one wrote:
  // replay the earlier sessions of the same beat first.
  const sessionsOfStory = dirname(dirname(c.file));
  const own = basename(dirname(c.file));
  const stamp = (d: string) => Number(d.split("-").at(-1));
  const earlier = readdirSync(sessionsOfStory)
    .filter((d) => d.startsWith(`${c.beat}-`) && stamp(d) < stamp(own))
    .sort((a, b) => stamp(a) - stamp(b))
    .flatMap((d) =>
      readdirSync(join(sessionsOfStory, d))
        .filter((f) => f.endsWith(".jsonl"))
        .map((f) => join(sessionsOfStory, d, f)),
    )
    .flatMap((f) => lines(f).map(parse));
  const before = [...earlier, ...entries.slice(0, c.refusal)];
  const results = new Map<string, any>();
  for (const e of before)
    if (e?.message?.role === "toolResult")
      results.set(e.message.toolCallId, e.message);
  for (const e of before) {
    if (e?.message?.role !== "assistant") continue;
    for (const call of e.message.content ?? []) {
      if (
        call.type !== "toolCall" ||
        !["write_file", "edit_file", "record_gestures"].includes(call.name)
      )
        continue;
      if (results.get(call.id)?.isError) continue;
      const tool = byName.get(call.name);
      if (!tool) return { status: "tool-gone", tool: call.name, root };
      try {
        const out = await tool.execute(
          call.id,
          JSON.parse(swap(JSON.stringify(call.arguments))),
        );
        if (out?.isError) throw new Error(text(out));
      } catch (err) {
        return {
          status: "replay-diverged",
          tool: call.name,
          error: String((err as Error).message).slice(0, 200),
          root,
        };
      }
    }
  }
  // Today's refusal for that state; a state that now renders is not a repair case.
  let refusal: string;
  try {
    const out = await (render.execute as any)("check", {
      beat: c.beat,
      format,
    });
    if (!out.isError) return { status: "now-passes", root };
    refusal = text(out);
  } catch (e) {
    refusal = String((e as Error).message);
  }

  // The session up to the refusal, its last tool result replaced by today's refusal, under the new root.
  const key = {
    story: c.story,
    owner: "skill:chart-beat" as const,
    slot: c.beat,
    attempt: Date.now(),
  };
  const dir = sessionDir(root, key);
  mkdirSync(dir, { recursive: true });
  const last = entries[c.refusal]!;
  last.message.content = [{ type: "text", text: refusal }];
  const head = all
    .slice(0, c.refusal)
    .map((l, i) =>
      i === 0 ? JSON.stringify({ ...entries[0], cwd: root }) : swap(l),
    );
  writeFileSync(
    join(dir, basename(c.file)),
    `${[...head, swap(JSON.stringify(last))].join("\n")}\n`,
  );

  const systemPrompt = `You are the chart-beat craft step of Splash, running locally. The Splash root is ${root}. The story is ${storyDir}. You act only through your tools.\n\n${await contractText(choice.kit, format, { typedStaging, beat: c.beat })}`;
  const session = await openSession({
    runRoot: root,
    key,
    systemPrompt,
    tools,
    keepRecentTokens: PROFILES["skill:chart-beat"].keepRecentTokens,
    modelId,
  });
  const steps: { tool: string; error: boolean; text: string }[] = [];
  session.subscribe((ev: any) => {
    if (ev.type !== "tool_execution_end") return;
    steps.push({
      tool: ev.toolName,
      error: ev.isError,
      text: text(ev.result).slice(0, 160),
      // A failed render's refusal sits at the end of its output: kept, so a --clean run still says why.
      ...(ev.isError && ev.toolName === "render_beat"
        ? { tail: text(ev.result).slice(-600) }
        : {}),
    });
    if (ev.toolName === "render_beat" && !ev.isError) passed = true;
    // A refusal outside beat.mjs (a missing map key) ends the repair: no edit can fix it.
    if (ev.toolName === "render_beat" && ev.isError && text(ev.result).includes("not something beat.mjs can fix"))
      outside = true;
    if (passed || outside || steps.length >= maxCalls) session.agent.abort();
  });
  const t0 = Date.now();
  let error = "";
  console.error("messages loaded:", session.agent.state.messages.length);
  // optiq serve sometimes ends a turn as "toolUse" with no tool call and an empty reasoning block (box plot, choropleth,
  // 2026-11-21): that is the server losing the call, not the teacher stopping. Drop the empty turn and ask again.
  const empty = (m: any) =>
    m?.role === "assistant" &&
    !(m.content ?? []).some(
      (x: any) => x.type === "toolCall" || (x.type === "text" && x.text.trim()),
    );
  let retries = 0;
  let nudge = "";
  for (;;) {
    try {
      if (nudge) await session.prompt(nudge);
      else await session.agent.continue();
    } catch (e) {
      error = String((e as Error).message).slice(0, 300);
      console.error("continue:", error);
    }
    const msgs = session.agent.state.messages;
    nudge = "";
    if (passed || outside || steps.length >= maxCalls || retries >= MAX_RETRIES)
      break;
    // A turn cut at the token cap with no call (area chart, 26B, 2026-11-24: 1,666 s of prose) is told so, like the driver.
    if (cappedTurn(msgs)) {
      retries++;
      nudge =
        "[harness] Your last turn ran to the token limit with no tool call, so it did nothing. Do not explain: call the tool the last message needs now.";
      continue;
    }
    if (!empty(msgs.at(-1))) break;
    retries++;
    session.agent.state.messages = msgs.slice(0, -1);
  }
  const kept = join(outDir, `${c.story}-${c.beat}-${key.attempt}`);
  mkdirSync(kept, { recursive: true });
  cpSync(dir, join(kept, "session"), { recursive: true });
  if (existsSync(join(beatDir, "beat.mjs")))
    cpSync(join(beatDir, "beat.mjs"), join(kept, "beat.mjs"));
  return {
    status: passed ? "repaired" : outside ? "outside-beat" : "not-repaired",
    error,
    retries,
    seconds: Math.round((Date.now() - t0) / 1000),
    refusal: refusal.slice(0, 200),
    steps,
    idleRenders,
    root,
  };
}

if (import.meta.main) {
  const noKey = mapKeyMissing(process.env);
  if (noKey && !process.argv.includes("--list")) {
    console.error(noKey);
    process.exit(2);
  }
  const arg = (n: string, d?: string) => {
    const i = process.argv.indexOf(`--${n}`);
    return i > 0 ? process.argv[i + 1] : d;
  };
  const since = Date.parse(arg("since", "2026-11-14")!);
  const limit = Number(arg("limit", "10"));
  const modelId = arg("model", "osaurus-26b")!;
  const maxCalls = Number(arg("calls", "12"));
  const out = arg(
    "out",
    join(homedir(), ".splash-harness", "repair-replay", "results.jsonl"),
  )!;
  mkdirSync(dirname(out), { recursive: true });
  // --models: a models file for a runner the shipped one does not fit (optiq serve wants a "sk-optiq-" key).
  const models = arg("models");
  if (models) (ARMS as any)[modelId].modelsPath = resolve(models);
  const cases = findCases(since);
  // One case per story first, so a short trial spreads over stories rather than one story's many sessions.
  const seen = new Set<string>();
  const order0 = new Set<Case>();
  const order = [
    ...cases.filter(
      (c) => !seen.has(c.story) && !!seen.add(c.story) && !!order0.add(c),
    ),
    ...cases.filter((c) => !order0.has(c)),
  ];
  console.log(
    `${cases.length} cases in ${new Set(cases.map((c) => c.story)).size} stories; replaying ${Math.min(limit, order.length)}`,
  );
  if (process.argv.includes("--list")) {
    for (const c of order.slice(0, limit))
      console.log(c.run, c.beat, c.refusal);
    process.exit(0);
  }
  // --resume: skip the cases the out file already holds, so a run stopped for a fix restarts where it was.
  const done = new Set(
    process.argv.includes("--resume") && existsSync(out)
      ? readFileSync(out, "utf8")
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((l) => {
            const d = JSON.parse(l);
            return `${d.run}#${d.beat}`;
          })
      : [],
  );
  // --only <story>: replay that story's cases alone, to test a fix on the case that showed the defect.
  const only = arg("only");
  for (const c of order
    .filter((c) => !only || c.story === only)
    .slice(0, limit)
    .filter((c) => !done.has(`${c.run}#${c.beat}`))) {
    let res: any;
    try {
      res = await replay(c, modelId, maxCalls, dirname(out));
    } catch (e) {
      res = {
        status: "crashed",
        error: String((e as Error).message).slice(0, 300),
      };
    }
    if (res.root && process.argv.includes("--clean"))
      rmSync(res.root, { recursive: true, force: true });
    appendFileSync(
      out,
      `${JSON.stringify({ ...c, model: modelId, ...res })}\n`,
    );
    console.log(
      c.story,
      c.beat,
      res.status,
      res.seconds ?? "",
      res.steps?.map((s: any) => `${s.tool}${s.error ? "✗" : "✓"}`).join(" ") ??
        res.error ??
        "",
    );
  }
}
