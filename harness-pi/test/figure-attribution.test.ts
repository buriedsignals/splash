import { describe, expect, it } from "bun:test";
import { misattributedFigure, placesNamed } from "../src/figure-attribution.ts";

// Synthetic table: two places whose series never overlap, and a third one only named by the text.
const table = {
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "number" },
    { name: "value", type: "number" },
  ],
  rows: [
    ["North Vale", "NVL", 2000, 12.5],
    ["North Vale", "NVL", 2024, 31.2],
    ["Vale", "VAL", 2000, 61.4],
    ["Vale", "VAL", 2024, 88.7],
    ["Ostland", "OST", 2000, 40.1],
    ["Ostland", "OST", 2024, 47.3],
  ],
};

// The beat marks Vale on the map, as the 12B marked SDN: a place the beat refers to without naming it in prose.
const one = (text: string) =>
  misattributedFigure(
    [
      { path: "gestures[0].card[0]", text },
      { path: "gestures[0].marks[0]", text: "VAL" },
    ],
    table,
  );

describe("misattributedFigure", () => {
  it("should flag a figure printed after one place when only another place holds it", () => {
    expect(one("North Vale (88.7 %) has the lowest rate.")?.owner).toBe("Vale");
  });

  it("should pass a figure printed after the place that holds it", () => {
    expect(
      one("North Vale (31.2 %) has the lowest rate, Vale reaches 88.7 %."),
    ).toBeNull();
  });

  it("should read figures written with a decimal comma", () => {
    expect(
      one("Vale passes from 61,4 % to 88,7 % while Ostland reaches 47,3 %."),
    ).toBeNull();
  });

  it("should flag a swapped series in a sentence naming both places", () => {
    expect(
      one("Ostland passes from 61.4 % to 88.7 %, Vale from 40.1 % to 47.3 %.")
        ?.name,
    ).toBe("Ostland");
  });

  it("should not attribute a gap stated after a cue word to the place before it", () => {
    expect(
      one(
        "Between North Vale (31.2 %) and Ostland (47.3 %) the gap is 16.1 points, and 31.2 for 2024.",
      ),
    ).toBeNull();
  });

  it("should give the place's own values in the refusal", () => {
    expect(one("North Vale (88.7 %) has the lowest rate.")?.own).toEqual([
      12.5, 31.2,
    ]);
  });
  it("should flag a figure read back to a place whose own figures were already given", () => {
    expect(
      one("Vale passes from 61.4 % to 88.7 % while Ostland passes from 61.4 % to 47.3 %.")?.name,
    ).toBe("Ostland");
  });

  it("should pass a figure that reads back to the place named earlier in the clause", () => {
    expect(one("Vale stays above the level of Ostland: 88.7 % in 2024.")).toBeNull();
  });

  it("should pass a figure that sits more than two words after the name", () => {
    expect(one("Ostland's parliament and 88.7 % in Vale's.")).toBeNull();
  });

  it("should pass a threshold stated after a comparison word", () => {
    expect(one("Only Ostland exceeds 61.4 %.")).toBeNull();
  });

  it("should pass a figure that a preposition hands to the next place", () => {
    expect(one("In 2024 it was 88.7 % in Vale and 47.3 % in Ostland.")).toBeNull();
  });

  it("should not take a region's average as any place's figure", () => {
    expect(
      misattributedFigure(
        [{ path: "title", text: "Europe: 47.3 %, Ostland: 47.3 %." }],
        { rows: [...table.rows, ["Europe", "OWID_EUR", 2024, 61.4]] },
      ),
    ).toBeNull();
  });

  it("should pass a figure that no place in data.json holds", () => {
    expect(one("North Vale (99.9 %) has the lowest rate.")).toBeNull();
  });

  it("should pass a figure the place holds even when another place holds it too", () => {
    expect(
      misattributedFigure(
        [{ path: "title", text: "Vale (88.7 %) leads Ostland." }],
        { rows: [...table.rows, ["Ostland", "OST", 2010, 88.7]] },
      ),
    ).toBeNull();
  });

  it("should pass a figure the clause gives to another subject", () => {
    expect(
      one("Ostland trails the leading place at 88.7 %."),
    ).toBeNull();
  });

  it("should pass a whole number without a unit, a count rather than a reading", () => {
    expect(one("North Vale reserves 61 seats for women.")).toBeNull();
  });
});

describe("placesNamed", () => {
  const coded = {
    columns: [
      { name: "entity", type: "text" },
      { name: "code", type: "text" },
      { name: "year", type: "number" },
      { name: "value", type: "number" },
    ],
    rows: [
      ["East Timor", "TLS", 2000, 1],
      ["Andorra", "AND", 2000, 99],
    ],
  };

  it("should read a place from its upper-case code", () => {
    expect(placesNamed("· TLS", coded)).toEqual(["East Timor"]);
  });

  it("should not read the word 'and' as the code AND", () => {
    expect(placesNamed("Laos and East Timor", coded)).toEqual(["East Timor"]);
  });
});

// sealed6-ca-electricity-mix (12B, 2026-12-02): "hydro produced 52.8 per cent" is Hydro's share of 2025's total, and
// Coal's 52.8 TWh in another year matched it by chance; six attempts were refused over a true title.
describe("a share a place's own values make of the whole", () => {
  const mix = {
    columns: [
      { name: "source", type: "text" },
      { name: "group", type: "text" },
      { name: "year", type: "number" },
      { name: "twh", type: "number" },
    ],
    rows: [
      ["Coal", "fossil", 2000, 70.5],
      ["Coal", "fossil", 2010, 51.9],
      ["Coal", "fossil", 2025, 20.0],
      ["Hydro", "renewable", 2025, 105.6],
      ["Wind", "renewable", 2025, 38.0],
      ["Nuclear", "nuclear", 2025, 40.0],
    ],
  };
  const total = 20 + 105.6 + 38 + 40;
  const title = (text: string) => misattributedFigure([{ path: "title[0]", text }], mix);
  it("should not refuse a place's share of its year's total", () => {
    // 105.6 of 203.6 is 51.9 %, the very figure Coal holds for 2010.
    const share = ((105.6 / total) * 100).toFixed(1);
    expect(title(`In 2025 hydro produced ${share} per cent of the electricity, coal far less`)).toBeNull();
  });
  it("should not refuse a group's share of its year's total", () => {
    const share = (((105.6 + 38) / total) * 100).toFixed(1);
    expect(title(`Renewable sources made ${share} per cent in 2025, and coal fell`)).toBeNull();
  });
  it("should still refuse another place's raw value printed as a place's", () => {
    expect(title("In 2010 hydro produced 51.9 TWh, as coal did")?.owner).toBe("Coal");
  });
});
