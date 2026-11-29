import { describe, expect, it } from "bun:test";
import { validateGestures } from "../craft/_shared/gesture-core.mjs";

// A world electricity map (12B on Osaurus, 2026-11-29) highlighted South Sudan, Sudan and Chad with the note
// "South Sudan: 5.4%". The guard that reads a figure after a mark's name found "Sudan" inside "South Sudan", told the
// model 5.4 was another mark's figure, and offered "South Sudan: 66.0%" — Sudan's rate printed as South Sudan's.
const ROWS = [
  { name: "South Sudan", value: 5.4 },
  { name: "Chad", value: 13.4 },
  { name: "Sudan", value: 66 },
  { name: "Niger", value: 20.1 },
];
const CLAIM = { takeaway: "South Sudan had the lowest access to electricity, at 5.4%.", unit: "%" };
const highlight = (note: string) => () =>
  validateGestures({ gestures: [{ do: "highlight", marks: ["South Sudan", "Sudan", "Chad"], note }], rows: ROWS, family: "length", format: "static", claim: CLAIM });

describe("a mark's name written inside a longer mark's name", () => {
  it("should read the figure after South Sudan as South Sudan's, not Sudan's", () => {
    expect(highlight("South Sudan: 5.4%")).not.toThrow();
  });

  it("should still refuse Sudan's name followed by another mark's figure", () => {
    expect(highlight("Sudan: 5.4%")).toThrow(/Sudan draws 66/);
  });

  it("should not read a mark's name inside a longer word that names no mark", () => {
    const claim = { takeaway: "Niger and Chad lag behind.", unit: "%" };
    const note = "Nigeria was at 13.4% in 2000; today Chad 13.4%, Niger 20.1%";
    const run = () => validateGestures({ gestures: [{ do: "highlight", marks: ["Niger", "Chad"], note }], rows: ROWS, family: "length", format: "static", claim });
    expect(run).not.toThrow();
  });
});
