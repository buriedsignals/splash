import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed-itu-least-connected (12B, 2026-11-23): a bracket over the next 8 lowest countries noted "796.3%", the sum of
// eight shares of each country's own population. The refusal offered "write … 796.3%", the note itself, three times.
const ROWS = [
  { name: "Burundi", value: 11.1 },
  { name: "Chad", value: 12.6 },
  { name: "Niger", value: 16.9 },
  { name: "Malawi", value: 17.9 },
  { name: "Ethiopia", value: 19.4 },
  { name: "Somalia", value: 19.9 },
  { name: "Madagascar", value: 20.4 },
  { name: "Mozambique", value: 21.2 },
  { name: "Sierra Leone", value: 22.0 },
];
const NEXT = ROWS.slice(1).map((r) => r.name);
const SUM = ROWS.slice(1).reduce((s, r) => s + r.value, 0);
const claim = {
  takeaway: "Burundi has the smallest share of people online, 11.1 %, of any country measured.",
  subject: "Burundi.",
  comparison: "The next 8 lowest countries.",
};
const refusalOf = (note: string) => {
  try {
    // Strict: outside it the sum's repair is applied, and the refusal this file reads is never raised.
    strictly(() => validateGestures({
      gestures: [{ do: "highlight", mark: "Burundi" }, { do: "bracket", marks: NEXT, note }],
      rows: ROWS,
      family: "length",
      format: "static",
      claim,
    }));
  } catch (e) {
    if (e instanceof GestureRefusal) return e;
    throw e;
  }
  throw new Error("accepted");
};

describe("a sum of percentages", () => {
  it("should be refused for a bracket over rows that are each a percentage", () => {
    expect(refusalOf(`The next 8 lowest countries: ${SUM.toFixed(1)}%`).field).toBe("gestures[1].note");
  });

  it("should never offer the refused note itself as the fix", () => {
    const note = `The next 8 lowest countries: ${SUM.toFixed(1)}%`;
    expect(refusalOf(note).fix?.set?.value).not.toBe(note);
  });

  it("should offer the rows' range in place of their sum", () => {
    expect(refusalOf(`The next 8 lowest countries: ${SUM.toFixed(1)}%`).fix?.set?.value).toBe("The next 8 lowest countries: 12.6–22.0%");
  });
});

describe("a refusal's fix", () => {
  it("should never be the refused note, even where no share rule applies", () => {
    const rows = [
      { name: "A", value: 40 },
      { name: "B", value: 30 },
      { name: "C", value: 20 },
    ];
    let fix: unknown = "accepted";
    try {
      validateGestures({
        gestures: [{ do: "bracket", marks: ["B", "C"], note: "B and C: 50%" }],
        rows,
        family: "length",
        format: "static",
        claim: { takeaway: "A leads with 40 tonnes.", subject: "A.", comparison: "B and C." },
      });
    } catch (e) {
      fix = e instanceof GestureRefusal ? e.fix?.set?.value : e;
    }
    expect(fix).not.toBe("B and C: 50%");
  });
});
