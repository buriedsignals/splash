import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { repairGestures } from "../craft/_shared/gesture-core.mjs";

// sealed-cm-map-2024 seeded (Qwen3.5-9B on Osaurus, 2026-11-28): the beat kept only three-letter codes, so Kosovo
// ("OWID_KOS") was in no row, yet its filter named it; the repair put Barbados, the closest spelling, in its place,
// and the page filtered on a country the takeaway never names.
const rows = [
  { name: "Nigeria", value: 10.4 },
  { name: "Niger", value: 10.1 },
  { name: "Somalia", value: 9.9 },
  { name: "Chad", value: 9.7 },
  { name: "Barbados", value: 1.2 },
  { name: "France", value: 0.4 },
];
const claim = { takeaway: "In 2024 about one child in ten died before five in Nigeria, Niger, Somalia and Chad." };
const marksAfter = (marks: string[]) =>
  repairGestures({ gestures: [{ do: "highlight", marks }], rows, family: "length", format: "web", claim }).gestures[0]
    .marks;

describe("a marks entry no drawn row is spelt like", () => {
  it("should be dropped, not replaced by the closest spelling", () => {
    expect(marksAfter(["Nigeria", "Niger", "Somalia", "Chad", "OWID_KOS"])).toEqual(["Nigeria", "Niger", "Somalia", "Chad"]);
  });

  it("should still correct a misspelt row", () => {
    expect(marksAfter(["Nigeria", "Niger", "Somallia", "Chad"])).toEqual(["Nigeria", "Niger", "Somalia", "Chad"]);
  });
});
