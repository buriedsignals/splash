// sealed6-pl-mix-change rerun (qwen3.5-9b, 2026-12-10): the waterfall printed "−0" over hydro's −0.3 TWh step and "+0"
// over a +0.4 step and over nuclear's 0, at the chart's whole-number precision. A step its format rounds to nothing
// prints one decimal; a step of nothing prints "0", unsigned.
import { describe, expect, it } from "bun:test";
import { signedStep } from "../craft/_shared/signed-step.mjs";

const whole = (v: number) => Math.round(v).toLocaleString("pl-PL");
describe("a step's signed label", () => {
  it("should print a fall the format rounds to nothing with one decimal", () => {
    expect(signedStep(-0.3, whole)).toBe("−0,3");
  });
  it("should print a step of nothing unsigned", () => {
    expect(signedStep(0, whole)).toBe("0");
  });
  it("should print a step the format reads as it does", () => {
    expect(signedStep(13.2, whole)).toBe("+13");
  });
});

describe("a step's decimal mark", () => {
  it("should follow an English format's grouping", () => {
    expect(signedStep(0.4, (v: number) => Math.round(v).toLocaleString("en-US"))).toBe("+0.4");
  });
});

// The same run's beat wrote its coal note as `-${fr(-stepCoal.value)} TWh`: "-43,2 TWh" printed with a hyphen beside
// bars signed "−43". A hyphen before a figure in a note is the minus sign.
import { bindPlaceholders } from "../craft/_shared/gesture-core.mjs";
describe("a note written with a hyphen before its figure", () => {
  it("should print the minus sign", () => {
    const [g] = bindPlaceholders([{ do: "highlight", mark: "Węgiel", note: "-43,2 TWh" }], [{ name: "Węgiel", value: -43.2 }], { language: "pl", takeaway: "spadła o 43,2 TWh" });
    expect(g.note).toBe("−43,2 TWh");
  });
  it("should leave a range's hyphen", () => {
    const [g] = bindPlaceholders([{ do: "highlight", mark: "Węgiel", note: "2015-2025" }], [{ name: "Węgiel", value: -43.2 }], { language: "pl", takeaway: "spadła o 43,2 TWh" });
    expect(g.note).toBe("2015-2025");
  });
});
