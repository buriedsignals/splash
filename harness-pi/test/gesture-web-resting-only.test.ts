import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): four highlights and no control a reader asks for; the
// refusal named a filter on the subject as the value that works, and the craft stopped after the same failure 3x.
const ROWS = [
  { name: "Iceland", value: 46 },
  { name: "Finland", value: 45.5 },
  { name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland, 45.5 in Finland and 14.7 in Cyprus." };
const input = { gestures: [{ do: "highlight", mark: "Iceland" }, { do: "highlight", mark: "Cyprus" }], rows: ROWS, family: "length", format: "web", claim };

describe("a web page whose every gesture rests on it", () => {
  it("should gain the control the refusal names", () => {
    expect(validateGestures(input).gestures.map((g: { do: string }) => g.do)).toContain("filter");
  });

  it("should still refuse it in a measurement", () => {
    expect(() => strictly(() => validateGestures(input))).toThrow(/reader asks for/);
  });
});

describe("a web page of counts whose every gesture rests on it", () => {
  it("should leave the bracket, which states a sum, to the beat", () => {
    const counts = [{ name: "Iceland", value: 30 }, { name: "Finland", value: 90 }, { name: "Cyprus", value: 20 }];
    expect(() => validateGestures({ ...input, rows: counts, claim: { takeaway: "Finland holds 90 seats, Iceland 30 and Cyprus 20." } })).toThrow(/reader asks for/);
  });
});
