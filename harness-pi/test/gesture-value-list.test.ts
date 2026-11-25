import { describe, expect, it } from "bun:test";
import { prepareGestureArguments } from "../src/tools/gestures.ts";

const prepared = (g: Record<string, unknown>) =>
  (prepareGestureArguments({ gestures: [g] }) as { gestures: Record<string, unknown>[] }).gestures[0];

// sealed2-fr-europe-lowest (Qwen3.5-9B on Osaurus, 2026-11-25): a compare carried "value": [0.98, 1.1], the schema
// answered "must be number, must be string, must match a schema in anyOf", and the model never recorded a list again.
describe("record_gestures — a list given as a gesture's value", () => {
  it("should drop a list value from a gesture that draws no value", () => {
    expect("value" in prepared({ do: "compare", mark: ["UKR", "MLT"], value: [0.98, 1.1] })).toBe(false);
  });

  it("should unwrap a one-figure list on a reference", () => {
    expect(prepared({ do: "reference", mark: ["UKR"], value: [0.98] }).value).toBe(0.98);
  });

  it("should drop a several-figure list on a reference, leaving its note to give the figure", () => {
    expect("value" in prepared({ do: "reference", note: "2.1 keeps a population steady", value: [2.1, 1.8] })).toBe(false);
  });
});
