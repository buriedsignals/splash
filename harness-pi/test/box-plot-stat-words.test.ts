// A box plot's note that names a statistic states THAT statistic. The first bench of sealed6-gr-summer-maxima as a box
// plot (2026-12-10) offered "διάμεσος 33,4" for Kalamata as "a value that works": 33.4 is its first quartile, its
// median is 35.0, and the page published it.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";
import * as wordsModule from "../craft/_shared/stat-words.mjs";

const { modelOf, nameLevels, positionHooks } = familyModule as any;
const { statRefusal } = wordsModule as any;
const K = { name: "Kalamata", median: 35, max: 42.6, min: 29.4, q1: 33.4, n: 79 };
const L = { name: "Larissa", median: 36.4, max: 40.4, min: 30.8, q1: 35.2, n: 76 };
const said = (note: string, rows = [K, L]) => statRefusal(note, rows, [K, L])?.fixed;

describe("a note that names a statistic", () => {
  it("should offer the subject's median, not its quartile, for a wrong median", () => {
    expect(said("διάμεσος 33,4 °C έναντι 36,4 °C")).toBe("διάμεσος 35,0 °C έναντι 36,4 °C");
  });
  it("should accept the two medians", () => {
    expect(said("médiane 35,0 contre 36,4")).toBeUndefined();
  });
  it("should accept the gap between the two medians", () => {
    expect(said("the median is 1.4 degrees lower")).toBeUndefined();
  });
  it("should offer the maximum where the kit printed the median under the word maximum", () => {
    expect(said("μέγιστο: 35,0 °C", [K])).toBe("μέγιστο: 42,6 °C");
  });
  it("should read highest value as the maximum", () => {
    expect(said("Υψηλότερη τιμή: 35,0 °C", [K])).toBe("Υψηλότερη τιμή: 42,6 °C");
  });
  it("should let the median govern a measure whose own name says maximum", () => {
    expect(said("διάμεσος μέγιστη θερμοκρασία 36,4 °C", [L])).toBeUndefined();
  });
  it("should read each figure by its own word", () => {
    expect(said("maximum 42.6, median 33.4", [K])).toBe("maximum 42.6, median 35.0");
  });
  it("should leave a figure under no statistic's word to the core", () => {
    expect(said("33.4 to 37.1", [K])).toBeUndefined();
  });
  it("should leave a count of readings alone", () => {
    expect(said("median over 79 days", [K])).toBeUndefined();
  });
  it("should leave the digits of a row's name alone", () => {
    const row = { ...K, name: "Site 12" };
    expect(statRefusal("median Site 12: 35.0", [row], [row])).toBeUndefined();
  });
});

describe("the box plot's hooks", () => {
  const rows = [
    { name: "A", values: [10, 20, 30, 40, 90] },
    { name: "B", values: [50, 60, 70, 80, 85] },
  ];
  it("should refuse a quartile stated as the median", () => {
    const model = modelOf("box-plot", { rows });
    const hooks = positionHooks(model);
    expect(() => hooks.refuse({ do: "annotate", note: "median 20" }, { index: 0, marks: ["A"] })).toThrow(/median 30/);
  });
});

// The same bench at 375 px: "Ηράκλειο" and "Θεσσαλονίκη" were cut by the next column's name. Names that share no word
// cannot be shortened by columnNames, so they take turns on two lines, or three.
describe("nameLevels", () => {
  it("should keep one line when every name fits its column", () => {
    expect(nameLevels([30, 30, 30], 50)).toBe(1);
  });
  it("should take two lines when neighbours would touch", () => {
    expect(nameLevels([50, 45, 55, 52, 70, 50], 50)).toBe(2);
  });
  it("should take three lines when two are not enough", () => {
    expect(nameLevels([120, 120, 120, 120], 45)).toBe(3);
  });
});
