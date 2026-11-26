import { describe, expect, it } from "bun:test";
import {
  GestureRefusal,
  implicitAccent,
  repairGestures,
  strictly,
  validateGestures,
} from "../craft/_shared/gesture-core.mjs";

// sealed2-fr-korea-lowest (Qwen3.5-9B on Osaurus, 2026-11-26): subject "Macao, Hong Kong and South Korea", named as
// one list by a takeaway that counts nothing. Macao took the accent as the takeaway's first name, the highlight on
// South Korea only ringed it, and Hong Kong stayed grey in the final frame.
const ROWS = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.717 },
  { name: "South Korea", value: 0.72 },
  { name: "Taiwan", value: 0.87 },
  { name: "Singapore", value: 0.943 },
];
const CLAIM = {
  takeaway:
    "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data, all under 0.75 children per woman.",
  subject: "Macao, Hong Kong and South Korea",
};
const GESTURES = [
  { do: "highlight", mark: "South Korea" },
  { do: "reference", value: 0.75, note: "All under 0.75" },
  { do: "pull-back" },
];
const input = (gestures: object[], format = "video") => ({
  gestures,
  rows: ROWS,
  family: "length",
  format,
  claim: CLAIM,
});
const staged = (i: any) => validateGestures({ ...i, gestures: repairGestures(i).gestures }).gestures;

describe("a subject the takeaway names as one list", () => {
  it("should give no single row the subject's accent", () => {
    const gestures = staged(input(GESTURES));
    expect(implicitAccent(gestures)).toBeUndefined();
  });

  it("should refuse a video highlight of part of the list, offering the whole list", () => {
    let fix: any;
    try {
      strictly(() => validateGestures(input(GESTURES)));
    } catch (e) {
      if (e instanceof GestureRefusal) fix = (e as any).fix;
    }
    expect(fix?.set?.value?.marks).toEqual([
      "Macao",
      "Hong Kong",
      "South Korea",
    ]);
  });

  it("should highlight the whole list once repaired", () => {
    const gestures = staged(input(GESTURES));
    expect(gestures[0].marks).toEqual(["Macao", "Hong Kong", "South Korea"]);
  });

  it("should leave a scrolly's card highlighting its own row", () => {
    const gestures = staged(input(GESTURES, "scrolly"));
    expect(gestures[0].marks).toEqual(["South Korea"]);
  });

  it("should keep one subject when the takeaway names the rows apart", () => {
    const claim = {
      takeaway:
        "In 2023 Macao had the lowest rate, 0.66, followed by Hong Kong at 0.72.",
      subject: "Macao and Hong Kong",
    };
    const gestures = staged({ ...input(GESTURES), claim });
    expect(gestures[0].subject).toBe("Macao");
  });
});
