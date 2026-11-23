// gx-dumbbell-range-plot scrolly, Gemma 26B (replay, 2026-11-22): the title states the gain, "La Pologne a gagné 5,0
// ans", and the beat drew every row from 0 to its gain to get it past the headline guard — the gain drawn as a range
// that starts at a life expectancy of zero. The data holds no zero: a from of 0 on every row is not a reading.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";

const { assertPairedFromIsRead, modelOf } = familyModule as any;
const model = (rows: any[]) => modelOf("dumbbell-range-plot", { rows, format: (v: number) => String(v), unit: "ans" });
const refusal = (rows: any[], cells: number[]) => {
  try {
    assertPairedFromIsRead(model(rows), ["2000", "2023"], cells);
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};
const cells = [73.8, 78.8, 76.6, 79.1];

describe("a dumbbell whose every row starts at zero", () => {
  const gains = [{ name: "Pologne", from: 0, to: 5.0 }, { name: "États-Unis", from: 0, to: 2.5 }];
  it("should refuse naming the first moment", () => {
    expect(refusal(gains, cells)).toContain("at 2000");
  });
  it("should say the gain is the move between the two readings", () => {
    expect(refusal(gains, cells)).toContain("the move between");
  });
  it("should accept rows read at both moments", () => {
    expect(refusal([{ name: "Pologne", from: 73.8, to: 78.8 }, { name: "États-Unis", from: 76.6, to: 79.1 }], cells)).toBe("");
  });
  it("should accept a zero the data holds", () => {
    expect(refusal(gains, [0, 5.0, 0, 2.5])).toBe("");
  });
});
