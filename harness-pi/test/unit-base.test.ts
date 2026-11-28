import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { validateGestures } from "../craft/_shared/gesture-core.mjs";
// @ts-expect-error untyped kit module
import { assertUnitBase } from "../craft/_shared/unit-base.mjs";

// sealed-cm-map-2024 seeded (12B on Osaurus, 2026-11-28): the column is a per cent rate (Chad 9.73, much of Europe
// 0.2) and the confirmed takeaway says "0.2 per cent", but the beat wrote unit "deaths per 1,000 live births" and
// format "${v} per 1,000"; the web page printed "Chad 9.73 per 1,000", a tenth of the real rate, and nothing refused it.
const TAKEAWAY =
  "In 2024 about one child in ten died before the age of five in Nigeria, Niger, Somalia and Chad, against 0.2 per cent or less in much of Europe.";
const VALUES = [9.73, 10.4, 10.1, 9.2, 0.2, 0.3, 0.4];

describe("assertUnitBase", () => {
  it("should refuse a per 1,000 unit over values the takeaway reads per cent", () => {
    expect(() =>
      assertUnitBase(TAKEAWAY, "deaths per 1,000 live births", VALUES),
    ).toThrow(/per cent/);
  });

  it("should name the figure the takeaway reads in its refusal", () => {
    expect(() =>
      assertUnitBase(TAKEAWAY, "deaths per 1,000 live births", VALUES),
    ).toThrow(/0\.2 per cent/);
  });

  it("should accept a per cent unit", () => {
    expect(() =>
      assertUnitBase(
        TAKEAWAY,
        "per cent of children dying before five",
        VALUES,
      ),
    ).not.toThrow();
  });

  it("should accept a unit that names no base", () => {
    expect(() =>
      assertUnitBase(TAKEAWAY, "child mortality rate", VALUES),
    ).not.toThrow();
  });

  it("should leave a per cent figure no drawn value reads to the other checks", () => {
    expect(() =>
      assertUnitBase(
        "Mortality fell by 40 per cent.",
        "deaths per 1,000 live births",
        [97.3, 4.1],
      ),
    ).not.toThrow();
  });

  it("should refuse a per cent unit over values the takeaway reads per 1,000", () => {
    expect(() =>
      assertUnitBase(
        "Chad lost 97.3 children per 1,000 born in 2024.",
        "% of live births",
        [97.3, 4.1],
      ),
    ).toThrow(/per 1,000/);
  });
});

describe("a gesture plan under a unit in the wrong base", () => {
  it("should be refused", () => {
    const rows = [
      { name: "Chad", value: 9.73 },
      { name: "Niger", value: 10.4 },
      { name: "France", value: 0.2 },
    ];
    expect(() =>
      validateGestures({
        gestures: [{ do: "highlight", marks: ["Chad"] }],
        rows,
        family: "length",
        format: "web",
        claim: { takeaway: TAKEAWAY, unit: "deaths per 1,000 live births" },
      }),
    ).toThrow(/per cent/);
  });
});
