import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  modelDir,
  pinDrift,
  readPin,
  runVersions,
  weightsPin,
} from "../eval/osaurus-versions.ts";
import { ARMS } from "../src/pi.ts";

function modelsRoot() {
  const root = mkdtempSync(join(tmpdir(), "mlx-"));
  writeFileSync(join(root, ".DS_Store"), "");
  const dir = join(root, "mlx-community", "Qwen3.5-9B-OptiQ-4bit");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "config.json"), '{"a":1}');
  writeFileSync(join(dir, "model.safetensors.index.json"), '{"weight_map":{}}');
  return { root, dir };
}

describe("osaurus versions", () => {
  it("should find a model directory by its served id whatever the case, past stray files", () => {
    const { root, dir } = modelsRoot();
    expect(modelDir("qwen3.5-9b-optiq-4bit", root)).toBe(dir);
  });

  it("should change the weights pin when the shard index changes", () => {
    const { dir } = modelsRoot();
    const before = weightsPin(dir);
    writeFileSync(
      join(dir, "model.safetensors.index.json"),
      '{"weight_map":{"x":"y"}}',
    );
    expect(weightsPin(dir)).not.toBe(before);
  });

  it("should report no drift when the app and the weights match the pin", () => {
    const pin = { osaurus: "0.25.31", weights: { m: "abc" } };
    expect(
      pinDrift({ osaurus: "0.25.31", model: "m", weights: "abc" }, pin),
    ).toEqual([]);
  });

  it("should name the app version when Osaurus moved", () => {
    const pin = { osaurus: "0.25.31", weights: { m: "abc" } };
    expect(
      pinDrift({ osaurus: "0.26.0", model: "m", weights: "abc" }, pin).join(
        " ",
      ),
    ).toContain("0.26.0");
  });

  it("should name the model when its weights moved", () => {
    const pin = { osaurus: "0.25.31", weights: { m: "abc" } };
    expect(
      pinDrift({ osaurus: "0.25.31", model: "m", weights: "def" }, pin).join(
        " ",
      ),
    ).toContain("m");
  });

  it("should say a model has no pin rather than pass it silently", () => {
    const pin = { osaurus: "0.25.31", weights: {} };
    expect(
      pinDrift({ osaurus: "0.25.31", model: "m", weights: "def" }, pin),
    ).toHaveLength(1);
  });
});

describe("runVersions", () => {
  it("should record nothing for a run off Osaurus", () => {
    expect(
      runVersions("gemma-4-12b", "llama-server", { osaurus: "x", weights: {} }),
    ).toBeUndefined();
  });

  it("should record the versions and the drift for a run on Osaurus", () => {
    const r = runVersions("no-such-model-anywhere", "osaurus", {
      osaurus: "0.0.0",
      weights: {},
    });
    expect(r?.drift.length).toBe(2);
  });
});

describe("serve/osaurus.pin.json", () => {
  it("should pin the weights of both students", () => {
    const pin = readPin();
    const students = [ARMS.osaurus.id, ARMS["osaurus-qwen"].id];
    expect(students.filter((id) => !pin?.weights[id])).toEqual([]);
  });
});
