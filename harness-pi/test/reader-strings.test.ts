import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  LANGUAGES,
  READER_STRINGS,
  readerString,
  missingReaderStrings,
} from "../craft/_shared/reader-strings.mjs";

const CRAFT = join(import.meta.dirname, "..", "craft");

describe("the reader strings table", () => {
  it("should hold every key in every supported language", () => {
    expect(missingReaderStrings(READER_STRINGS)).toEqual([]);
  });

  it("should name the language a key is missing in", () => {
    const table = {
      ...READER_STRINGS,
      noData: { ...READER_STRINGS.noData, pl: undefined },
    };
    expect(missingReaderStrings(table)).toEqual(["noData:pl"]);
  });

  it("should give a Greek story Greek defaults", () => {
    expect(readerString("noData", "el")).toBe("χωρίς στοιχεία");
  });

  it("should read a region tag by its language", () => {
    expect(readerString("readingLabel", "pt-BR")).toBe("Leitura: ");
  });

  it("should refuse a language the table does not carry, naming the key", () => {
    expect(() => readerString("switchedRest", "ja")).toThrow(
      /switchedRest.*ja/,
    );
  });

  it("should cover the nine languages the plan names", () => {
    expect([...LANGUAGES].sort()).toEqual([
      "de",
      "el",
      "en",
      "es",
      "fr",
      "it",
      "nl",
      "pl",
      "pt",
    ]);
  });
});

describe("a kit's defaults on an English story", () => {
  it("should print 'countries switched' on a treemap, not 'pays basculés'", () => {
    const src = readFileSync(
      join(CRAFT, "static", "treemap", "DirectedTreemap.tsx"),
      "utf8",
    );
    expect(src).not.toContain('"pays basculés"');
  });

  it("should leave no French default literal in any listed kit", () => {
    const FRENCH = [
      "Lecture :",
      "autres pays",
      "pays basculés",
      "des ${all} pays",
      "pays sous",
      "au-dessus",
    ];
    const kits = [
      "static/box-plot/DirectedBoxplot.tsx",
      "static/flow-map-route-and-origin-destination/DirectedFlowMap.tsx",
      "_shared/GestureGeoPointStaticFlow.tsx",
      "static/treemap/DirectedTreemap.tsx",
      "static/scatter-and-bubble/DirectedScatter.tsx",
      "static/small-multiples/DirectedSmallMultiples.tsx",
    ];
    const code = (s: string) =>
      s
        .split("\n")
        .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
        .join("\n");
    const leaks = kits.flatMap((k) =>
      FRENCH.filter((w) =>
        code(readFileSync(join(CRAFT, k), "utf8")).includes(w),
      ).map((w) => `${k}: ${w}`),
    );
    expect(leaks).toEqual([]);
  });

  it("should draw an English small-multiples fold note when the beat gives none", async () => {
    const { foldNoteFor } = await import("../craft/_shared/reader-strings.mjs");
    expect(foldNoteFor("en")(6, 27)).toBe("6 of 27 countries");
  });
});

