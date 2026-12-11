// A box plot's note that names a statistic states THAT statistic. The first bench of sealed6-gr-summer-maxima as a box
// plot (2026-12-10) offered "διάμεσος 33,4" for Kalamata as "a value that works": 33.4 is its first quartile, its
// median is 35.0, and the page published it.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";
import * as coreModule from "../craft/_shared/gesture-core.mjs";
import * as wordsModule from "../craft/_shared/stat-words.mjs";

const { modelOf, nameLevels, positionHooks } = familyModule as any;
const { statRefusal, medianForMean, onlyMedians } = wordsModule as any;
const { bindPlaceholders } = coreModule as any;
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

// Run 6 (Qwen3.5-9B, 2026-12-11): "μέγιστο {value:Καλαμάτα} °C εναντίον μέσης τιμής {value:Λάρισα} °C" printed Kalamata's
// median under "maximum"; the refusal offered "μέγιστο 42,6 … 36,4", and refused that too when the model copied it.
describe("a note that sets one row's maximum against another's median", () => {
  const row = (r: typeof K, mean: number) => ({ name: r.name, value: r.median, stats: { ...r, mean } });
  const drawn = [row(K, 35.4), row(L, 36.5)];
  const bound = (note: string, language = "el") =>
    bindPlaceholders([{ do: "compare", marks: ["Kalamata", "Larissa"], note }], drawn, { language, takeaway: "42.6 and 36.4" })[0].note;
  it("should print under each placeholder the statistic its word names", () => {
    expect(bound("μέγιστο {value:Kalamata} °C εναντίον διαμέσου {value:Larissa} °C")).toBe("μέγιστο 42,6 °C εναντίον διαμέσου 36,4 °C");
  });
  it("should call the median the box draws a median, not a mean", () => {
    expect(bound("μέγιστο {value:Kalamata} °C εναντίον μέσης τιμής {value:Larissa} °C")).toBe("μέγιστο 42,6 °C εναντίον διαμέσου 36,4 °C");
  });
  it("should print the median under no statistic's word", () => {
    expect(bound("{value:Kalamata} against {value:Larissa}", "en")).toBe("35.0 against 36.4");
  });
  it("should print the median again after a figure another word named", () => {
    expect(bound("maximum {value:Kalamata}; Larissa {value:Larissa}", "en")).toBe("maximum 42.6; Larissa 36.4");
  });
  it("should accept the note it prints", () => {
    expect(said("μέγιστο 42,6 °C εναντίον διαμέσου 36,4 °C")).toBeUndefined();
  });
  it("should offer a note that passes its own check", () => {
    const fixed = said("maximum 35.0, median 33.4", [K]);
    expect(fixed).toBe("maximum 42.6, median 35.0");
  });
  it("should rename a typed median called a mean", () => {
    expect(medianForMean("moyenne 36,4 °C", drawn)).toBe("médiane 36,4 °C");
  });
  it("should leave a true mean its name", () => {
    expect(medianForMean("average 35.4 °C", drawn)).toBe("average 35.4 °C");
  });
});

// Run 7's page (2026-12-11): "διάμεση 35,0 °C· διάμεση 36,4 °C · Καλαμάτα διάμεσος 35,0 · Λάρισα διάμεσος 36,4".
describe("a compare's note that only repeats the two medians", () => {
  const two = [{ name: "Καλαμάτα", stats: { median: 34.95 } }, { name: "Λάρισα", stats: { median: 36.4 } }];
  const only = (note: string) => onlyMedians(note, two);
  it("should be seen when it states the medians alone", () => {
    expect(only("διάμεση 35,0 °C· διάμεση 36,4 °C")).toBe(true);
  });
  it("should be seen when it names the rows too", () => {
    expect(only("Καλαμάτα: διάμεσος 35,0 °C · Λάρισα: διάμεσος 36,4 °C")).toBe(true);
  });
  it("should be seen when a conjunction joins them", () => {
    expect(only("διάμεσο 35,0 °C και 36,4 °C")).toBe(true);
  });
  it("should stay when it says the gap", () => {
    expect(only("διάμεσος 1,4 °C χαμηλότερη")).toBe(false);
  });
  it("should stay when it states another statistic", () => {
    expect(only("μέγιστο 42,6 °C εναντίον διαμέσου 36,4 °C")).toBe(false);
  });
  it("should stay when it says more than the figures", () => {
    expect(only("median 35.0 against 36.4, with fewer days")).toBe(false);
  });
});
