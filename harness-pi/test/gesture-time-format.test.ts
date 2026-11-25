import { describe, expect, it } from "bun:test";
import { timeModel } from "../craft/_shared/gesture-family-time.mjs";
import { timeFormat } from "../craft/_shared/gesture-time-run.mjs";

// sealed2-fr-france-italie (12B, 2026-11-25): forty-five years of two fertility rates collapse at two decimals between
// neighbouring years, so the whole series was printed at three, "France 1,639" and an axis of "1,750", under a title
// stating 1,64. A line prints its series' last readings side by side, not every reading at once.
const fr = (v: number) =>
  v.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const points = Array.from({ length: 45 }, (_, i) => [
  {
    series: "France",
    t: 1979 + i,
    key: String(1979 + i),
    value: 1.85 + 0.001 * ((i * 7) % 13),
  },
  {
    series: "Italie",
    t: 1979 + i,
    key: String(1979 + i),
    value: 1.25 + 0.001 * ((i * 5) % 11),
  },
]).flat();
points[88] = { ...points[88], value: 1.639 };
points[89] = { ...points[89], value: 1.198 };
const model = timeModel({ variant: "line", points, lang: "fr" });

describe("the format a line prints its labels in", () => {
  it("should keep the beat's two decimals when the series' last readings read apart", () => {
    expect(timeFormat(model, "line", fr, [])(1.639)).toBe("1,64");
  });

  it("should still add decimals when the last readings would print alike", () => {
    const close = points.map((p, i) => (i === 88 ? { ...p, value: 1.201 } : p));
    expect(
      timeFormat(
        timeModel({ variant: "line", points: close, lang: "fr" }),
        "line",
        fr,
        [],
      )(1.201),
    ).toBe("1,201");
  });
});
