// sealed3-ur-world-map (Qwen3.5-9B, web bars, 2026-11-27): subject "Japan and India" under the takeaway "In 2025
// Japan was 92.3 per cent urban and India 35.7 per cent." The page rested on Japan alone; India, whose figure the
// title prints, stayed grey.
import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

const ROWS = [
  { name: "Japan", value: 92.3 },
  { name: "Israel", value: 91.6 },
  { name: "Yemen", value: 37 },
  { name: "India", value: 35.7 },
];
const TAKEAWAY = "In 2025 Japan was 92.3 per cent urban and India 35.7 per cent.";
const GESTURES = [
  { do: "highlight", mark: "Japan" },
  { do: "compare", marks: ["Japan", "India"], label: "Japan versus India", note: "Japan 92.3%, India 35.7%" },
];
const refusal = (subject: string) => {
  try {
    strictly(() => validateGestures({ gestures: GESTURES, rows: ROWS, family: "length", format: "web", claim: { takeaway: TAKEAWAY, subject } }));
  } catch (e) {
    if (e instanceof GestureRefusal) return e as any;
    throw e;
  }
  return undefined;
};

describe("a web page whose subject lists two rows the takeaway names", () => {
  it("should refuse a rest that lights one of them, offering both", () => {
    expect(refusal("Japan and India")?.fix?.set?.value?.marks).toEqual(["Japan", "India"]);
  });
  it("should keep one subject when the storyboard names one", () => {
    expect(refusal("Japan")).toBeUndefined();
  });
});
