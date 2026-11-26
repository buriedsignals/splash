import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): "Hungary, 15.6 %: second lowest", true of a country
// 40th of 41, was refused as calling Hungary the lowest — three times, until the craft stopped.
const ROWS = [
  { name: "Iceland", value: 46 },
  { name: "Finland", value: 45.5 },
  { name: "France", value: 37 },
  { name: "Hungary", value: 15.6 },
  { name: "Cyprus", value: 14.7 },
];
const stage = (mark: string, note: string) => () =>
  strictly(() => validateGestures({ gestures: [{ do: "highlight", mark, note }, { do: "compare", marks: ["Iceland", "Cyprus"] }], rows: ROWS, family: "length", format: "web", claim: { takeaway: "In 2025 women held 46 per cent of the seats in Iceland, 45.5 in Finland and 37 in France, against 15.6 in Hungary and 14.7 in Cyprus." } }));

describe("an ordinal before a rank word", () => {
  it("should accept the second lowest on the row second from the bottom", () => {
    expect(stage("Hungary", "Hungary, 15.6 %: second lowest")).not.toThrow();
  });

  it("should accept the second highest on the row second from the top", () => {
    expect(stage("Finland", "Finland, 45.5 %: second-highest")).not.toThrow();
  });

  // The next seeded run: "Hungary, 15.6 % : second from bottom" was read as "bottom", and the value offered as working
  // was "Hungary, 15.6 % : second from".
  it("should accept second from bottom on the row second from the bottom", () => {
    expect(stage("Hungary", "Hungary, 15.6 % : second from bottom")).not.toThrow();
  });

  it("should accept second to last on the row second from the bottom", () => {
    expect(stage("Hungary", "Hungary, 15.6 %: second-to-last")).not.toThrow();
  });

  it("should accept second from the top on the row second from the top", () => {
    expect(stage("Finland", "Finland, 45.5 %: second from the top")).not.toThrow();
  });

  it("should refuse second from bottom on a row that is not", () => {
    expect(stage("France", "France, 37 %: second from bottom")).toThrow(/second from bottom/);
  });

  it("should refuse the second lowest on a row that is not", () => {
    expect(stage("France", "France, 37 %: second lowest")).toThrow(/second lowest/);
  });
});
