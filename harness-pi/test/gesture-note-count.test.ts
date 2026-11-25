// sealed2-fr-korea-lowest video (12B, Osaurus, 2026-11-24): a compare over ten of the lowest fertility rates noted
// "Next 7 lowest: Taiwan, Singapore…" and was refused for "states 7, which nothing this compare draws comes near": the
// 7 counts the places the note lists, it is not a value. The repair then dropped the note. A whole number that counts
// places ("next 7 lowest", "7 countries", "les 7 pays") is a count, not a figure of the rows.
// The note rides a highlight: a compare of ten rates is itself refused now (its against-rows would be summed).
import { describe, expect, it } from "bun:test";
import { GestureRefusal, validateGestures } from "../craft/_shared/gesture-core.mjs";

const ROWS = [
  ["Macao", 0.662], ["South Korea", 0.721], ["Hong Kong", 0.75], ["Taiwan", 0.865], ["Singapore", 0.97],
  ["Ukraine", 0.977], ["Puerto Rico", 0.999], ["China", 1.0], ["Malta", 1.045], ["Spain", 1.12], ["Niger", 6.1],
].map(([name, value]) => ({ name: name as string, value: value as number }));
const CLAIM = { takeaway: "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data." };
const LOWEST = ROWS.slice(0, 10).map((r) => r.name);
const refusal = (note: string): GestureRefusal | undefined => {
  try {
    validateGestures({
      gestures: [
        { do: "highlight", marks: LOWEST.slice(0, 3) },
        { do: "highlight", marks: LOWEST, note },
        { do: "pull-back" },
      ],
      rows: ROWS,
      family: "length",
      format: "video",
      claim: CLAIM,
    });
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a note that counts places", () => {
  it("should pass a whole number that counts the places a note lists", () => {
    expect(refusal("Next 7 lowest: Taiwan, Singapore, Ukraine, Puerto Rico, China, Malta, Spain")?.field).not.toBe("gestures[1].note");
  });
  it("should pass a French count of places", () => {
    expect(refusal("Les 7 autres pays restent sous 1,2")?.field).not.toBe("gestures[1].note");
  });
  it("should still refuse a whole number stated as a value nothing draws", () => {
    expect(refusal("Spain stands at 7")?.field).toBe("gestures[1].note");
  });
});

describe("a note that bounds the rows a gesture acts on", () => {
  it("should pass a bound every mark keeps", () => {
    expect(refusal("Restent sous 1,2")?.field).not.toBe("gestures[1].note");
  });
  it("should refuse a bound a mark breaks", () => {
    expect(refusal("Toutes à plus de 2")?.field).toBe("gestures[1].note");
  });
});

describe("a count of places that is false", () => {
  it("should refuse a count no set of the gesture's places holds", () => {
    expect(refusal("Next 5 lowest: Taiwan, Singapore, Ukraine, Puerto Rico, China, Malta, Spain")?.field).toBe("gestures[1].note");
  });
});
