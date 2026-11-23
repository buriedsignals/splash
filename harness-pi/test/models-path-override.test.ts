import { afterEach, describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadModel } from "../src/pi.ts";

// A measurement on a runner the shipped models file does not fit (optiq serve wants an "sk-optiq-" key): the
// sealed set run end to end through the CLI, 2026-11-23. repair-replay already takes --models; the CLI had no way.
describe("SPLASH_MODELS_PATH", () => {
  afterEach(() => delete process.env.SPLASH_MODELS_PATH);
  it("should load a local model from the models file it names", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-models-"));
    const file = join(dir, "models.json");
    writeFileSync(file, JSON.stringify({ providers: { "splash-local": { baseUrl: "http://127.0.0.1:1/v1", api: "openai-completions", apiKey: "sk-optiq-x", models: [{ id: "only-here", name: "x", input: ["text"], contextWindow: 1000, maxTokens: 100 }] } } }));
    process.env.SPLASH_MODELS_PATH = file;
    const { model } = await loadModel({ provider: "splash-local", id: "only-here" });
    expect(model.id).toBe("only-here");
  });
});
