import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): `{ do: "compare", mark: "CYP", note: "Cyprus, 14.7% vs
// Hungary, 15.6%: the two lowest" }` was refused with of: "whole" as the value that works — a sum shares of their own
// bases do not have — while the note named the second row itself; the same failure three times.
const ROWS = [
  { name: "Iceland", value: 46 },
  { name: "Finland", value: 45.5 },
  { name: "Hungary", value: 15.6 },
  { name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament, against 14.7 per cent in Cyprus and 15.6 per cent in Hungary." };
const compare = { do: "compare", mark: "Cyprus", note: "Cyprus, 14.7 % vs Hungary, 15.6 %: the two lowest" };
const input = { gestures: [{ do: "highlight", mark: "Iceland" }, compare], rows: ROWS, family: "length", format: "web", claim };

describe("a one-row compare whose note names the other row", () => {
  it("should compare the two rows the note names", () => {
    expect(validateGestures(input).gestures[1].marks).toEqual(["Cyprus", "Hungary"]);
  });

  it("should offer that pair, not the whole, in a measurement", () => {
    let fix: unknown;
    try {
      strictly(() => validateGestures(input));
    } catch (e) {
      fix = (e as { fix: unknown }).fix;
    }
    expect(JSON.stringify(fix)).toContain('"marks":["Cyprus","Hungary"]');
  });
});

describe("a one-row compare of shares whose note names no other row", () => {
  it("should not offer the whole, which shares do not add up to", () => {
    let fix: unknown;
    try {
      strictly(() => validateGestures({ ...input, gestures: [{ do: "highlight", mark: "Iceland" }, { do: "compare", mark: "Cyprus" }] }));
    } catch (e) {
      fix = (e as { fix: unknown }).fix;
    }
    expect(JSON.stringify(fix)).not.toContain("whole");
  });
});
