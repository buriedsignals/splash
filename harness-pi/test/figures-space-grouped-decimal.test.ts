// sealed6-pl-exports-partners (qwen3.5-9b, run 11): the note "27,1 %, 102 929 212 719,0 z 380 333 187 161,0 USD" was read
// as 102 929 212 and 719,0 — the first pattern backed off to a group boundary before the decimal comma — and refused
// three times against the drawn 102 929 212 719. A space-grouped figure with a decimal comma is one figure.
import { describe, expect, it } from "bun:test";
import { figuresIn } from "../craft/_shared/gesture-core.mjs";

describe("a space-grouped figure with a decimal comma", () => {
  it("should be read whole", () => {
    expect(figuresIn("102 929 212 719,0 USD").map((f: { value: number }) => f.value)).toEqual([102929212719]);
  });
  it("should be read whole with no-break spaces", () => {
    expect(figuresIn("380 333 187 161,0 USD").map((f: { value: number }) => f.value)).toEqual([380333187161]);
  });
  it("should still read a comma-grouped figure with a decimal point", () => {
    expect(figuresIn("1,234,567.5 people").map((f: { value: number }) => f.value)).toEqual([1234567.5]);
  });
  it("should still read two figures a space apart", () => {
    expect(figuresIn("in 2024 120 schools").map((f: { value: number }) => f.value)).toEqual([120]);
  });
});
