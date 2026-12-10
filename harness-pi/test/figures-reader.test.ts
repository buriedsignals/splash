// One reader of written figures for every guard (sealed6-pl-exports-partners, Qwen3.5-9B, 2026-12-10): six readers had
// drifted apart and each disagreed on some grouped figure. The table is the formats Intl writes in the sealed stories'
// languages, and the forms models type.
import { describe, expect, it } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { figureValues, readFigures } from "../craft/_shared/figures.mjs";

const NB = " ";
const NNB = " ";
const TABLE: [string, number[]][] = [
  ["1,234,567.5 people", [1234567.5]], // en
  [`1${NNB}234${NNB}567,5 habitants`, [1234567.5]], // fr (Intl)
  [`12${NB}345 osób`, [12345]], // pl (Intl)
  ["102 929 212 719,0 USD", [102929212719]], // pl, typed
  ["1.234.567,5 Einwohner", [1234567.5]], // de
  ["1.234.567 Einwohner", [1234567]], // de, no decimal
  ["1.234 Tonnen", [1.234]], // one point group stays a decimal
  ["12,5 %", [12.5]],
  ["−3,2 points", [-3.2]],
  ["+4 seats", [4]],
  ["1 234 km", [1234]], // thin space
  ["in 2024 120 schools", [2024, 120]],
  ["the 2nd largest", []],
  ["27,1 %, 102,9 mld USD z 380,3 mld USD", [27.1, 102.9, 380.3]],
  ["Ναι: 3.459,2 ευρώ", [3459.2]], // el
  ["١٢٣ and 45", [45]], // other digit systems are not read
];

describe("readFigures over the formats of the stories' languages", () => {
  for (const [text, want] of TABLE)
    it(`should read ${JSON.stringify(text)} as ${JSON.stringify(want)}`, () => {
      expect(readFigures(text).map((f: { value: number }) => f.value)).toEqual(want);
    });

  it("should say a letter is glued to the figure", () => {
    expect(readFigures("12Gt and 3 t").map((f: { glued: boolean }) => f.glued)).toEqual([true, false]);
  });

  it("should give the magnitudes without the sign", () => {
    expect(figureValues("−3 and 4")).toEqual([3, 4]);
  });
});

// Every guard reads figures through figures.mjs: a second grouped-number pattern is a reader drifting apart again.
describe("the harness's readers of grouped figures", () => {
  const shared = join(import.meta.dir, "../craft/_shared");
  const files = [
    ...readdirSync(shared).filter((f) => f.endsWith(".mjs") && f !== "figures.mjs").map((f) => join(shared, f)),
    join(import.meta.dir, "../src/editor-check.ts"),
    ...readdirSync(join(import.meta.dir, "../craft/scrolly")).map((k) => join(import.meta.dir, "../craft/scrolly", k, "render-beat.mjs")),
  ];
  const READER = /\\d\{1,3\}\(\?:\[/;
  // The one pattern that is not a reader: it finds a long digit run in a format's own output to compact it.
  const COMPACTOR = "{2,}(?:[.,]\\d+)?|-?\\d{8,}";
  it("should be figures.mjs alone", () => {
    const others = files.flatMap((f) => {
      let src = "";
      try {
        src = readFileSync(f, "utf8");
      } catch {
        return [];
      }
      return src.split("\n").flatMap((l, i) => (READER.test(l) && !l.includes(COMPACTOR) ? [`${f.split("harness-pi/")[1]}:${i + 1}`] : []));
    });
    expect(others).toEqual([]);
  });
});

describe("the title check over figures Intl writes", () => {
  const { mkdtempSync, writeFileSync } = require("node:fs");
  const { tmpdir } = require("node:os");
  const { assertHeadlineNumbersDrawn } = require("../craft/_shared/guards.mjs");
  const dataPath = join(mkdtempSync(join(tmpdir(), "figures-")), "data.json");
  writeFileSync(dataPath, JSON.stringify({ columns: [{ name: "name" }, { name: "n" }], rows: [["A", 12345], ["B", 1234567], ["C", 900]] }));

  it("should read a Polish no-break-space group as the drawn figure", () => {
    expect(() => assertHeadlineNumbersDrawn(`Szkoła A liczy 12${NB}345 uczniów.`, [12345, 600, 30], "bars", dataPath)).not.toThrow();
  });

  it("should read a German point-grouped figure as the drawn figure", () => {
    expect(() => assertHeadlineNumbersDrawn("B zählt 1.234.567 Einwohner.", [12345, 1234567, 900], "bars", dataPath)).not.toThrow();
  });
});
