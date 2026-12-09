// sealed6-me-water-stress (qwen3.5-9b, 2026-12-09): the beat's format was `${v.toFixed(1)} %`, so the map read "Kuwait
// 3850.5 %" and the key "1000.0 %" under a title of "3,850.5 per cent". A label prints its figure grouped as the title
// groups it.
import { describe, expect, it } from "bun:test";
import { groupThousands } from "../craft/_shared/guards.mjs";
import { mapFormat } from "../craft/_shared/gesture-geo-area-run.mjs";

const toFixed = (v: number) => `${v.toFixed(1)} %`;

describe("a format that prints no thousands separator", () => {
  it("should group a figure of four digits or more as the title does", () => {
    expect(groupThousands(toFixed, ["Kuwait withdrew 3,850.5 per cent"])(3850.5)).toBe("3,850.5 %");
  });
  it("should take the title's own separator", () => {
    expect(groupThousands((v: number) => `${v.toFixed(1).replace(".", ",")} %`, ["3 850,5 %"])(3850.5)).toBe("3 850,5 %");
  });
  it("should leave a figure under a thousand as it was", () => {
    expect(groupThousands(toFixed, [])(116.7)).toBe("116.7 %");
  });
  it("should group the map's labels", () => {
    expect(mapFormat(toFixed, ["In 2022 Kuwait withdrew 3,850.5 per cent"], [3850.5, 1509.9, 116.7])(1509.9)).toBe("1,509.9 %");
  });
});

describe("a format that prints a year beside the value", () => {
  it("should leave the year as written", () => {
    expect(groupThousands((v: number) => `${v.toFixed(0)} TWh in 2024`, [])(3850)).toBe("3,850 TWh in 2024");
  });
});
