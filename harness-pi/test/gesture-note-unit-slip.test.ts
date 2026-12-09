// sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-09): beat.mjs divided the rows by 1e9 but read Germany's own figure
// raw, so the bracket's note said "27062905945,0 %" for a share the donut draws as 27,1 %. The refusal ("which nothing this
// bracket draws comes near") told it to drop the note, three times: the figure is a drawn one off by a power of a
// thousand, and the refusal says so and hands back the drawn figure.
import { describe, expect, it } from "bun:test";
import { GestureRefusal } from "../craft/_shared/gesture-core.mjs";
import { partMarks, validatePart } from "../craft/_shared/gesture-family-part.mjs";

const ROWS = [
  ["Niemcy", 102.929], ["Czechy", 23.19], ["Francja", 22.1], ["Wielka Brytania", 20.4], ["Inne", 211.68],
].map(([name, value]) => ({ name: name as string, value: value as number }));
const CLAIM = { takeaway: "W 2024 roku Niemcy kupiły 27,1 % polskiego eksportu towarów." };
const refusal = (note: string): GestureRefusal | undefined => {
  try {
    validatePart({
      variant: "pie-and-donut",
      gestures: [{ do: "highlight", mark: "Niemcy" }, { do: "bracket", marks: ["Niemcy"], of: "whole", note }],
      marks: partMarks("pie-and-donut", ROWS),
      claim: CLAIM,
      format: "web",
    });
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a note whose figure is a drawn one off by a power of a thousand", () => {
  it("should name the unit slip", () => {
    expect(refusal("27062905945,0 %")?.message).toMatch(/1e9 times/);
  });
  it("should hand back the drawn figure", () => {
    expect(refusal("27062905945,0 %")?.message).toMatch(/27,1 %/);
  });
  it("should still pass the drawn figure", () => {
    expect(refusal("27,1 %")?.field).not.toBe("gestures[1].note");
  });
});
