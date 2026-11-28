// One Pi session per (story, owner, slot, attempt), persisted as Pi JSONL under the run root.
// A gate pause resumes the same session; a beat's second review or a routed-back revision gets a
// fresh one, so no session carries another beat's context. The directory is the index: the newest
// session file in a key's directory is that key's session.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  type AgentSession,
  createAgentSession,
  SessionManager,
  SettingsManager,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { estimateTokens, foldAt, HARNESS_OVERHEAD_TOKENS, TIER_FOLD } from "./budget.ts";
import { ARMS, fixedResources, loadModel } from "./pi.ts";
import type { OwnerId } from "./profiles.ts";

export interface SessionKey {
  story: string;
  owner: OwnerId;
  /** The storyboard slot a beat-scoped owner works on; "story" for story-scoped owners. */
  slot: string;
  attempt: number;
}

export function sessionDir(runRoot: string, key: SessionKey): string {
  return join(
    runRoot,
    ".splash-harness",
    "sessions",
    key.story,
    key.owner.replace(":", "-"),
    `${key.slot}-${key.attempt}`,
  );
}

export function hasSession(runRoot: string, key: SessionKey): boolean {
  const dir = sessionDir(runRoot, key);
  return existsSync(dir) && readdirSync(dir).some((f) => f.endsWith(".jsonl"));
}

const LEVELS = ["off", "minimal", "low", "medium", "high"] as const;
export type Thinking = (typeof LEVELS)[number];

/**
 * One thinking setting for every arm (plan KTD4): SPLASH_THINKING, default off. Teacher, student and the dataset
 * must agree on it; on the local 12B llama-server caps it with --reasoning-budget 400.
 */
export function thinkingLevel(env = process.env): Thinking {
  const raw = (env.SPLASH_THINKING ?? "off").trim().toLowerCase();
  const level = raw === "on" ? "medium" : raw;
  if (!(LEVELS as readonly string[]).includes(level))
    throw new Error(`SPLASH_THINKING is "${env.SPLASH_THINKING}": use off, on, ${LEVELS.slice(1).join(", ")}`);
  return level as Thinking;
}

export interface OpenOptions {
  runRoot: string;
  key: SessionKey;
  systemPrompt: string;
  tools: ToolDefinition[];
  keepRecentTokens: number;
  provider?: string;
  modelId?: string;
}

export async function openSession(opts: OpenOptions): Promise<AgentSession> {
  const arm = ARMS[opts.modelId ?? "stock"];
  const { modelRuntime, model } = await loadModel(arm ?? { provider: opts.provider, id: opts.modelId });
  const tier = arm?.tier ?? "12b";
  model.maxTokens = outputCap(opts.key.owner, model.maxTokens);
  const { session } = await createAgentSession({
    cwd: opts.runRoot,
    model,
    modelRuntime,
    thinkingLevel: thinkingLevel(),
    resourceLoader: fixedResources(opts.systemPrompt),
    sessionManager: SessionManager.continueRecent(
      opts.runRoot,
      sessionDir(opts.runRoot, opts.key),
    ),
    settingsManager: SettingsManager.inMemory({
      compaction: {
        enabled: true,
        // Pi compacts past contextWindow - reserveTokens: reserve what lies above this session's fold point.
        reserveTokens:
          model.contextWindow -
          foldAt(estimateTokens(opts.systemPrompt) + HARNESS_OVERHEAD_TOKENS, tier, model.contextWindow),
        keepRecentTokens: Math.max(opts.keepRecentTokens, TIER_FOLD[tier].keep),
      },
      // A long prompt on a laptop can take many minutes before the first byte comes back.
      httpIdleTimeoutMs: 30 * 60_000,
      retry: { enabled: true, maxRetries: 2 },
    }),
    noTools: "builtin",
    customTools: opts.tools,
  });
  const previous = session.agent.transformContext;
  session.agent.transformContext = async (messages, signal) =>
    dropEmptyTurns(previous ? await previous(messages, signal) : messages);
  return session;
}

type Message = Parameters<NonNullable<AgentSession["agent"]["transformContext"]>>[0][number];

/**
 * The context the model sees, without the assistant turns that said nothing and called no tool. Tom's L5
 * (fine-tuning docs/tuning-12b.md:217-221): empty turns left in context draw more empty turns. The harness already
 * answers such a turn with a [harness] prompt; the empty turn itself no longer reaches the next request. The two user
 * turns the drop leaves side by side are merged, since a chat template may require roles to alternate.
 */
export function dropEmptyTurns(messages: Message[]): Message[] {
  const out: Message[] = [];
  for (const m of messages) {
    if (m.role === "assistant" && Array.isArray(m.content)) {
      const spoke = m.content.some(
        (c) => c.type === "toolCall" || (c.type === "text" && c.text.trim() !== ""),
      );
      if (!spoke) continue;
    }
    const last = out.at(-1);
    if (m.role === "user" && last?.role === "user") {
      const parts = (c: typeof m.content) => (typeof c === "string" ? [{ type: "text" as const, text: c }] : c);
      out[out.length - 1] = { ...last, content: [...parts(last.content), ...parts(m.content)] };
      continue;
    }
    out.push(m);
  }
  return out;
}

/** Owners whose turns only talk and record: none writes a file. */
const TALK: readonly OwnerId[] = ["persona:editor", "skill:storyboard", "persona:designer", "skill:deliver"];

/**
 * A talk turn's output cap. A cut turn is only cut on our side: Osaurus generates on to the request's cap and
 * the next turn waits behind it (storyboard runs 4 and 5, 2026-11-11, ten minutes per loop). Talk turns wrote
 * 695 tokens at most over 879 turns; craft keeps the model's cap, since it writes whole files.
 */
export function outputCap(owner: OwnerId, modelMax: number): number {
  return TALK.includes(owner) ? Math.min(2_048, modelMax) : modelMax;
}
