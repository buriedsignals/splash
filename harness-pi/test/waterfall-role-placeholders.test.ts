// sealed6-pl-mix-change (qwen3.5-9b, 2026-12-10): a bridge's pull-back wrote note "{value:closing}" and was refused
// three times — "closing" was no drawn row, and the closing level (named "2024") was not one either. A bridge's opening
// and closing levels are read by their role and by their own name.
import { describe, expect, it } from "bun:test";
import { createStack, validateStack } from "../craft/_shared/gesture-family-stack.mjs";

const stack = () =>
  createStack({
    variant: "waterfall-bridge",
    bars: [{ name: "2015", parts: { "2015": 164.3 } }, { name: "Węgiel", parts: { "Węgiel": -37 } }, { name: "Słońce", parts: { "Słońce": 44.5 } }],
    parts: ["2015", "Węgiel", "Słońce"],
    closing: { name: "2024", value: 171.8 },
  });
const claim = { language: "pl", takeaway: "Od 2015 do 2024 produkcja wzrosła ze 164,3 do 171,8 TWh." };
const noteOf = (note: string, g: Record<string, unknown> = { do: "pull-back" }) => {
  const out = validateStack({ gestures: [{ ...g, note }], stack: stack(), format: "static", claim });
  return (out.gestures ?? out)[0].note;
};

describe("a bridge's levels read by role", () => {
  it("should read {value:closing} as the closing level", () => {
    expect(noteOf("{value:closing}")).toBe("171,8");
  });
  it("should read {value:opening} as the opening level", () => {
    expect(noteOf("{value:opening}", { do: "name", mark: "2015" })).toBe("164,3");
  });
  it("should read the closing level by its own name", () => {
    expect(noteOf("{value:2024}")).toBe("171,8");
  });
});
