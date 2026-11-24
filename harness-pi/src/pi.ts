// The harness owns everything Pi would otherwise discover: no ~/.pi settings, no project skills,
// no extensions but the harness's own payload fix. A session sees exactly the system prompt and tools the harness gives it.
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { Tier } from "./budget.ts";
import {
  createExtensionRuntime,
  type Extension,
  ModelRuntime,
  type ResourceLoader,
} from "@earendil-works/pi-coding-agent";

export const SERVE_DIR = resolve(import.meta.dirname, "..", "serve");

/** The local server, on the port serve/llama-server.sh reads from SPLASH_PORT (8090 by default). */
export const LOCAL_SERVER = `http://127.0.0.1:${process.env.SPLASH_PORT ?? "8090"}`;

export function agentDir(): string {
  return (
    process.env.SPLASH_HARNESS_AGENT_DIR ??
    join(homedir(), ".splash-harness", "pi-agent")
  );
}

/** The model arms a run can name with --model: the local student and the OpenRouter teacher. */
export const ARMS: Record<
  string,
  { provider: string; id: string; modelsPath: string; tier: Tier }
> = {
  stock: {
    provider: "splash-local",
    id: "gemma-4-12b",
    modelsPath: join(SERVE_DIR, "models.json"),
    tier: "12b",
  },
  // The same 12B as MLX OptiQ 4-bit under Osaurus, Tom's launch runner (REMI §6): SPLASH_PORT=1337 SPLASH_ROUTE=osaurus.
  osaurus: {
    provider: "splash-local",
    id: "gemma-4-12b-it-optiq-4bit",
    modelsPath: join(SERVE_DIR, "models.json"),
    tier: "12b",
  },
  // The ladder's next rung down (Tom, REMI: shrink step by step), same runner and quantisation as the 12B.
  "osaurus-e4b": {
    provider: "splash-local",
    id: "gemma-4-e4b-it-optiq-4bit",
    modelsPath: join(SERVE_DIR, "models.json"),
    tier: "12b",
  },
  // Tom's shipped main model (going-sovereign: Qwen3.5-9B beat a 4B and another 9B on his hardest phase); sampling is the
  // model card's non-thinking setting.
  "osaurus-qwen": {
    provider: "splash-local",
    id: "qwen3.5-9b-optiq-4bit",
    modelsPath: join(SERVE_DIR, "models.json"),
    tier: "12b",
  },
  // The 26B-A4B on the local server (T3 run locally first, 2026-11-07: free, and the Mac is the target).
  local26: {
    provider: "splash-local",
    id: "gemma-4-26b",
    modelsPath: join(SERVE_DIR, "models.json"),
    tier: "26b",
  },
  // The teacher on the Mac (realignment 2.1, Rémy 2026-11-20): Tom's teacher model, same runner and quantisation as the students.
  "osaurus-26b": {
    provider: "splash-local",
    id: "gemma-4-26b-a4b-it-optiq-4bit",
    modelsPath: join(SERVE_DIR, "models.json"),
    tier: "26b",
  },
  // The teacher is Gemma 4 26B-A4B (Tom, REMI §2/§8); the 31B stays for a gate the 26B fails.
  teacher: {
    provider: "splash-teacher",
    id: "google/gemma-4-26b-a4b-it",
    modelsPath: join(SERVE_DIR, "models.teacher.json"),
    tier: "26b",
  },
  "teacher-free": {
    provider: "splash-teacher",
    id: "google/gemma-4-26b-a4b-it:free",
    modelsPath: join(SERVE_DIR, "models.teacher.json"),
    tier: "26b",
  },
  teacher31: {
    provider: "splash-teacher",
    id: "google/gemma-4-31b-it",
    modelsPath: join(SERVE_DIR, "models.teacher.json"),
    tier: "31b",
  },
  "teacher31-free": {
    provider: "splash-teacher",
    id: "google/gemma-4-31b-it:free",
    modelsPath: join(SERVE_DIR, "models.teacher.json"),
    tier: "31b",
  },
};

/**
 * The serving route a result was measured on (Tom, REMI §1: label every result by route). The local
 * provider is llama-server unless SPLASH_ROUTE names another (osaurus); the teacher is OpenRouter.
 */
export function routeOf(arm: string): string {
  const a = ARMS[arm];
  if (!a) return "unknown";
  return a.provider === "splash-teacher"
    ? "openrouter"
    : (process.env.SPLASH_ROUTE ?? "llama-server");
}

export async function loadModel({
  provider = "splash-local",
  id = "gemma-4-12b",
  modelsPath = join(SERVE_DIR, "models.json"),
}: { provider?: string; id?: string; modelsPath?: string } = {}) {
  // SPLASH_MODELS_PATH: a local runner the shipped file does not fit (optiq serve wants an "sk-optiq-" key).
  if (provider === "splash-local" && process.env.SPLASH_MODELS_PATH) modelsPath = process.env.SPLASH_MODELS_PATH;
  const modelRuntime = await ModelRuntime.create({
    authPath: join(agentDir(), "auth.json"),
    modelsPath,
    refreshOnCreate: false,
  });
  const model = modelRuntime.getModel(provider, id);
  if (!model)
    throw new Error(`model ${provider}/${id} is not declared in ${modelsPath}`);
  if (provider === "splash-local") model.baseUrl = `${LOCAL_SERVER}/v1`;
  return { modelRuntime, model };
}

/**
 * optiq serve's vision frontend iterates every message's content, so an assistant turn that only
 * calls tools (sent as content: null) crashes the request once an image is in the context.
 */
export function nullFreeAssistantContent<P>(payload: P): P {
  const messages = (payload as { messages?: Array<{ role?: string; content?: unknown }> }).messages;
  if (!Array.isArray(messages)) return payload;
  return { ...payload, messages: messages.map((m) => (m.role === "assistant" && m.content == null ? { ...m, content: "" } : m)) };
}

// The one hook the harness itself installs; it never adds tools, prompts or skills.
function payloadFixExtension(): Extension {
  const path = "builtin:splash-payload-fix";
  return {
    path,
    resolvedPath: path,
    hidden: true,
    sourceInfo: { path, source: "splash-harness", scope: "temporary", origin: "top-level" } as Extension["sourceInfo"],
    handlers: new Map([["before_provider_request", [async (event: { payload: unknown }) => nullFreeAssistantContent(event.payload)]]]),
    tools: new Map(),
    messageRenderers: new Map(),
    commands: new Map(),
    flags: new Map(),
    shortcuts: new Map(),
  } as Extension;
}

export function fixedResources(systemPrompt: string): ResourceLoader {
  return {
    getExtensions: () => ({
      extensions: [payloadFixExtension()],
      errors: [],
      runtime: createExtensionRuntime(),
    }),
    getSkills: () => ({ skills: [], diagnostics: [] }),
    getPrompts: () => ({ prompts: [], diagnostics: [] }),
    getThemes: () => ({ themes: [], diagnostics: [] }),
    getAgentsFiles: () => ({ agentsFiles: [] }),
    getSystemPrompt: () => systemPrompt,
    getSystemPromptSource: () => undefined,
    getAppendSystemPrompt: () => [],
    getAppendSystemPromptSources: () => [],
    extendResources: () => {},
    reload: async () => {},
  };
}

export async function serverIsUp(baseUrl = LOCAL_SERVER): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
