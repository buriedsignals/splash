// What Osaurus does on our route, measured rather than assumed (audit 2026-11-27, point 5; Tom's REMI §6/§9, B4):
// the versions to pin, whether a shared prefix is served from cache, how often tool_choice "required" yields a tool
// call, and the process memory and cold prefill time at each phase's context size.
// Usage: bun harness-pi/eval/osaurus-probe.ts --model gemma-4-12b-it-optiq-4bit [--port 1337] [--json out.json] [--only tool_choice]
// Never during a run: it loads the model and fills the prefix cache.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  osaurusVersions,
  pinDrift,
  readPin,
  type Versions,
} from "./osaurus-versions.ts";

const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const MODEL = arg("model") ?? "";
const PORT = arg("port", process.env.SPLASH_PORT ?? "1337");
const BASE = `http://127.0.0.1:${PORT}/v1`;
if (!MODEL) {
  console.error(
    "usage: bun eval/osaurus-probe.ts --model <id> [--port 1337] [--json out.json]",
  );
  process.exit(2);
}

function osaurusPid(): number | undefined {
  const r = Bun.spawnSync(["pgrep", "-x", "osaurus"]);
  const pid = Number(r.stdout.toString().trim().split("\n")[0]);
  return Number.isFinite(pid) && pid > 0 ? pid : undefined;
}

/** The process's physical footprint in MB, Metal buffers included (macOS footprint). */
function footprintMB(pid: number | undefined): number | undefined {
  if (!pid) return undefined;
  const out = Bun.spawnSync(["footprint", "-p", String(pid)]).stdout.toString();
  const m = out.match(/Footprint:\s*([\d.]+)\s*(MB|GB|KB)/);
  if (!m) return undefined;
  return Math.round(
    Number(m[1]) * (m[2] === "GB" ? 1024 : m[2] === "KB" ? 1 / 1024 : 1),
  );
}

// Filler text with no repetition a cache could short-cut on: numbered sentences.
const filler = (tokens: number, seed: string) =>
  Array.from(
    { length: Math.ceil(tokens / 53) },
    (_, i) =>
      `Row ${i} of ${seed}: the share in year ${1950 + (i % 76)} was ${(i * 7) % 100} per cent.`,
  ).join(" ");

type Timed = {
  ttftMs: number;
  totalMs: number;
  promptTokens?: number;
  cachedTokens?: number;
  text: string;
  toolCalls: number;
};

// The request the route sends (the activity log of a real run, 2026-11-27): thinking off, the model's own sampling
// from serve/models.json, a 2048-token budget. A probe without these measured a thinking Qwen instead.
const modelEntry = Object.values(
  JSON.parse(
    readFileSync(
      join(import.meta.dirname, "..", "serve", "models.json"),
      "utf8",
    ),
  ).providers as Record<
    string,
    { models: { id: string; samplingParams?: Record<string, number> }[] }
  >,
)
  .flatMap((p) => p.models)
  .find((m) => m.id === MODEL);
const ROUTE = {
  ...(modelEntry?.samplingParams ?? {}),
  chat_template_kwargs: { enable_thinking: false, preserve_thinking: true },
};

const step = (msg: string) =>
  console.error(`[probe ${new Date().toISOString().slice(11, 19)}] ${msg}`);

async function chat(body: Record<string, unknown>): Promise<Timed> {
  const t0 = performance.now();
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(900_000),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      ...ROUTE,
      stream: true,
      stream_options: { include_usage: true },
      ...body,
    }),
  });
  if (!res.ok || !res.body)
    throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  let ttft = 0;
  let text = "";
  let toolCalls = 0;
  let usage:
    | {
        prompt_tokens?: number;
        prompt_tokens_details?: { cached_tokens?: number };
      }
    | undefined;
  const decoder = new TextDecoder();
  let buf = "";
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    buf += decoder.decode(chunk, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:") || line === "data: [DONE]") continue;
      const ev = JSON.parse(line.slice(5));
      const d = ev.choices?.[0]?.delta;
      if (d && (d.content || d.tool_calls || d.reasoning_content) && !ttft)
        ttft = performance.now() - t0;
      if (d?.content) text += d.content;
      for (const tc of d?.tool_calls ?? []) if (tc.function?.name) toolCalls++;
      if (ev.usage) usage = ev.usage;
    }
  }
  return {
    ttftMs: Math.round(ttft),
    totalMs: Math.round(performance.now() - t0),
    promptTokens: usage?.prompt_tokens,
    cachedTokens: usage?.prompt_tokens_details?.cached_tokens,
    text,
    toolCalls,
  };
}

const ask = (
  system: string,
  user: string,
  extra: Record<string, unknown> = {},
) =>
  chat({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    max_tokens: 8,
    temperature: 0,
    ...extra,
  });

const out = arg("json");
const report: Record<string, unknown> = {
  at: new Date().toISOString(),
  model: MODEL,
  port: PORT,
};
const pid = osaurusPid();
report.versions = osaurusVersions(MODEL);
const pin = readPin();
report.drift = pin
  ? pinDrift(report.versions as Versions, pin)
  : ["serve/osaurus.pin.json is missing"];
report.servedModels = (
  (await (await fetch(`${BASE}/models`)).json()) as { data?: { id: string }[] }
).data?.map((m) => m.id);
report.memoryIdleMB = footprintMB(pid);

// Load, then the prefix: a fresh nonce makes the first request cold; the second shares the prefix and changes only
// the last user turn, as every turn of a session does; the third repeats the second.
step("load");
await ask("Answer in one word.", "Ready?");
report.memoryLoadedMB = footprintMB(pid);
// The one tool the tool_choice probe offers (Tom measured "required" at 7/10 on his route).
const tools = [
  {
    type: "function",
    function: {
      name: "record_slot",
      description: "Record one field of a slot.",
      parameters: {
        type: "object",
        properties: { field: { type: "string" }, value: { type: "string" } },
        required: ["field", "value"],
      },
    },
  },
];

const only = arg("only");
if (only !== "tool_choice") {
  const nonce = crypto.randomUUID();
  const prefix = `${nonce}\n${filler(8000, nonce)}`;
  step("prefix cold");
  const cold = await ask(prefix, "What is row 3's year? One word.");
  const warm = await ask(prefix, "What is row 5's year? One word.");
  const same = await ask(prefix, "What is row 5's year? One word.");
  report.prefixCache = {
    promptTokens: cold.promptTokens,
    coldTtftMs: cold.ttftMs,
    warmTtftMs: warm.ttftMs,
    repeatTtftMs: same.ttftMs,
    cachedTokensReported: [
      cold.cachedTokens,
      warm.cachedTokens,
      same.cachedTokens,
    ],
    served: warm.ttftMs < cold.ttftMs * 0.4,
  };
}

step("tool_choice required x20");
// Two turns: one whose words call for no tool (does "required" force a call?) and one that asks for exactly the
// tool (does the call come back well formed?). Osaurus answers a turn that ends without the call with an error.
const N = 10;
const required = async (user: string) => {
  let calls = 0;
  let errors = 0;
  for (let i = 0; i < N; i++) {
    try {
      const r = await chat({
        messages: [
          { role: "system", content: "You help a journalist plan a chart." },
          { role: "user", content: `${user} (${i})` },
        ],
        tools,
        tool_choice: "required",
        max_tokens: 2048,
      });
      if (r.toolCalls > 0) calls++;
    } catch {
      errors++;
    }
  }
  return { calls, errors, of: N };
};
report.toolChoiceRequired = {
  noToolTurn: await required("Hello, how are you today?"),
  toolTurn: await required(
    "Record the field title with the value: Rents rose 40% in ten years.",
  ),
};

if (only !== "tool_choice") {
  // Memory at each phase's context size: storyboard turns run ~8k tokens, craft ~24k, a long craft near the 65k window.
  const memory: Record<string, unknown> = {};
  for (const size of [8000, 24000, 48000]) {
    step(`memory at ${size} tokens`);
    const s = crypto.randomUUID();
    try {
      const r = await ask(`${s}\n${filler(size, s)}`, "One word: ready?");
      memory[`${size}`] = {
        promptTokens: r.promptTokens,
        coldPrefillS: Math.round(r.ttftMs / 100) / 10,
        footprintMB: footprintMB(pid),
      };
    } catch (e) {
      memory[`${size}`] = { error: String(e), footprintMB: footprintMB(pid) };
    }
    if (out)
      writeFileSync(
        out,
        `${JSON.stringify({ ...report, memoryByContextMB: memory }, null, 2)}\n`,
      );
  }
  report.memoryByContextMB = memory;
}

if (out) writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
