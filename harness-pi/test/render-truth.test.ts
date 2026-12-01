import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderTruth } from "../src/figure-attribution.ts";

// Synthetic beats on disk, shaped like the three sealed5 repros the 2026-11-30 audit found (Indonesia 12B, Nevada 12B,
// LatAm Qwen), so no sealed file is read.
const dirs: string[] = [];
function beat(
  table: { columns: { name: string; type?: string }[]; rows: unknown[][] },
  module: string,
  staged?: unknown,
) {
  const dir = mkdtempSync(join(tmpdir(), "render-truth-"));
  dirs.push(dir);
  writeFileSync(join(dir, "data.json"), JSON.stringify(table));
  writeFileSync(join(dir, "beat.mjs"), module);
  if (staged) writeFileSync(join(dir, "gestures.json"), JSON.stringify(staged));
  return dir;
}
afterAll(() =>
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true })),
);

const yearly = (series: Record<string, [string, Record<number, number>]>) => ({
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "number" },
    { name: "value", type: "number" },
  ],
  rows: Object.entries(series).flatMap(([name, [code, byYear]]) =>
    Object.entries(byYear).map(([y, v]) => [name, code, Number(y), v]),
  ),
});

const cooking = yearly({
  Indonesia: ["IDN", { 2000: 6, 2014: 64, 2024: 90 }],
  World: ["OWID_WRL", { 2000: 47, 2014: 62, 2024: 75 }],
});

const latam = yearly({
  Haiti: ["HTI", { 2000: 3, 2024: 6 }],
  Guatemala: ["GTM", { 2000: 40, 2024: 51 }],
  Peru: ["PER", { 2000: 33, 2024: 87 }],
});

const monthly = {
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "month", type: "date" },
    { name: "rate", type: "number" },
  ],
  rows: [
    ["Nevada", "US-NV", "2020-03", 7.2],
    ["Nevada", "US-NV", "2020-04", 30.5],
    ["Nevada", "US-NV", "2026-10", 4.7],
    ["California", "US-CA", "2020-04", 16.1],
    ["California", "US-CA", "2026-10", 5],
  ],
};

const module = (fields: Record<string, unknown>) =>
  `export default ${JSON.stringify(fields)};`;

describe("renderTruth", () => {
  // p1-repro-vietnam-clean-cooking (12B, 2026-12-01): a compare over marks ["2024", "2014"] printed Vietnam's 2024 value,
  // and the check read it at 2014 alone, the last mark, and failed a true render.
  it("should read a figure under a gesture marking two years at either of them", async () => {
    const dir = beat(
      cooking,
      module({
        title: "Indonesia overtook the world",
        gestures: [{ do: "compare", marks: ["2024", "2014"], note: "Indonesia: 90% vs. World in 2014: 62%" }],
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should still flag a figure under a gesture marking two years that holds at neither", async () => {
    const dir = beat(
      cooking,
      module({
        title: "Indonesia overtook the world",
        gestures: [{ do: "compare", marks: ["2024", "2014"], note: "Indonesia: 6% vs. World in 2014: 62%" }],
      }),
    );
    expect((await renderTruth(dir)).map((d) => [d.place, d.figure])).toEqual([["Indonesia", "6%"]]);
  });

  it("should flag a callout giving Indonesia 6% where its row holds 90, with expected 90", async () => {
    const dir = beat(
      cooking,
      module({
        title: "Indonesia overtook the world",
        gestures: [
          {
            do: "compare",
            marks: ["2024 · Indonesia", "2024 · World"],
            note: "Indonesia: 6%, World: 75%",
          },
        ],
      }),
    );
    const [d] = await renderTruth(dir);
    expect(d).toMatchObject({
      kind: "misattributed",
      place: "Indonesia",
      figure: "6%",
      expected: [90],
    });
  });

  it("should flag a callout attached to the 2024 point when the figure is Indonesia's 2000 value", async () => {
    const dir = beat(
      cooking,
      module({
        title: "Indonesia overtook the world",
        gestures: [
          { do: "name", mark: "2024 · Indonesia", note: "Indonesia: 6%" },
        ],
      }),
    );
    expect((await renderTruth(dir))[0]?.expected).toEqual([90]);
  });

  it("should flag the second figure of 'from 6% in 2000 to 6% in 2024' against the 2024 reading", async () => {
    const dir = beat(
      cooking,
      module({ alt: "Indonesia rose from 6% in 2000 to 6% in 2024." }),
    );
    expect(await renderTruth(dir)).toMatchObject([
      { kind: "misattributed", time: "2024", expected: [90] },
    ]);
  });

  it("should flag a callout giving California 4.7 where 4.7 is Nevada's value in the named month", async () => {
    const dir = beat(
      monthly,
      module({
        title: "Nevada's spike",
        gestures: [
          {
            do: "compare",
            marks: ["2026-10 · California", "2026-10 · Nevada"],
            note: "Oct 2026: 4.7% (California, Nevada)",
          },
        ],
      }),
    );
    expect(await renderTruth(dir)).toMatchObject([
      { kind: "misattributed", place: "California", expected: [5] },
    ]);
  });

  it("should pass a title whose figures are all Nevada's at the months it names", async () => {
    const dir = beat(
      monthly,
      module({
        title:
          "Nevada's unemployment rate jumped from 7.2 per cent in March 2020 to 30.5 per cent in April 2020, and stood at 4.7 per cent in October 2026.",
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should flag a note giving Haiti 3% when the title fixes the beat to 2024, where Haiti holds 6", async () => {
    const dir = beat(
      latam,
      module({
        title:
          "In 2024 only 6 per cent of Haitians cooked mainly with clean fuels.",
        gestures: [
          {
            do: "highlight",
            mark: "HTI",
            note: "Haiti, the lowest in the region at 3 %",
          },
        ],
      }),
    );
    expect(await renderTruth(dir)).toMatchObject([
      { kind: "misattributed", place: "Haiti", time: "2024", expected: [6] },
    ]);
  });

  it("should pass a true note 'Haiti 6%, the region's lowest'", async () => {
    const dir = beat(
      latam,
      module({
        title:
          "In 2024 only 6 per cent of Haitians cooked mainly with clean fuels.",
        gestures: [
          {
            do: "highlight",
            mark: "HTI",
            note: "Haiti 6%, the region's lowest",
          },
        ],
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should not give a figure to a place the sentence names only after it", async () => {
    const dir = beat(
      latam,
      module({
        title:
          "In 2024 only 6 per cent of Haitians cooked mainly with clean fuels; Guatemala came next with 51 per cent.",
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should flag an unattached figure that none of the places named before it holds", async () => {
    const dir = beat(
      latam,
      module({
        title: "In 2024 Haiti trailed.",
        alt: "Haiti with the lowest value (3 %), followed by Guatemala (51 %).",
      }),
    );
    expect(await renderTruth(dir)).toMatchObject([
      { path: "alt", place: "Haiti", expected: [6] },
    ]);
  });

  it("should pass a derived difference between two named rows", async () => {
    const dir = beat(
      latam,
      module({
        title: "In 2024 Guatemala led Haiti.",
        gestures: [
          {
            do: "compare",
            marks: ["HTI", "GTM"],
            note: "Guatemala is 45 points above Haiti",
          },
        ],
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should flag a stated difference that is not the difference of the two marked rows", async () => {
    const dir = beat(
      latam,
      module({
        title: "In 2024 Guatemala led Haiti.",
        gestures: [
          {
            do: "compare",
            marks: ["HTI", "GTM"],
            note: "Difference of 48 % between them",
          },
        ],
      }),
    );
    expect(await renderTruth(dir)).toMatchObject([
      { kind: "invented", figure: "48 %" },
    ]);
  });

  it("should flag an invented figure that equals some unnamed pairwise difference on a 50-row beat", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => [
      `Place ${String.fromCharCode(65 + (i % 26))}${i}`,
      `P${i}`,
      2024,
      10 + i * 1.5,
    ]);
    const table = { columns: cooking.columns, rows };
    // 10 + 7 * 1.5 − 10 = 10.5 is a pairwise difference; no row holds 10.5 and the string names no row.
    const dir = beat(table, module({ subtitle: "The typical gap is 10.5 %." }));
    expect(await renderTruth(dir)).toMatchObject([
      { kind: "invented", figure: "10.5 %" },
    ]);
  });

  it("should flag a figure in a string naming no row that matches no value at any scale", async () => {
    const dir = beat(latam, module({ subtitle: "Access stalled at 12.5 %." }));
    expect(await renderTruth(dir)).toMatchObject([
      { kind: "invented", figure: "12.5 %" },
    ]);
  });

  it("should not treat a year or an ordinal as a data figure", async () => {
    const dir = beat(
      latam,
      module({ subtitle: "In 2025 Haiti ranked 3rd from the bottom." }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should read the recorded staging instead of beat.mjs's gestures", async () => {
    const dir = beat(
      cooking,
      module({
        title: "Indonesia overtook the world",
        gestures: [
          { do: "name", mark: "2024 · Indonesia", note: "Indonesia: 90%" },
        ],
      }),
      [{ do: "name", mark: "2024 · Indonesia", note: "Indonesia: 6%" }],
    );
    expect(await renderTruth(dir)).toMatchObject([
      { path: "gestures[0].note", expected: [90] },
    ]);
  });

  it("should pass a share the beat computed and drew in its own row", async () => {
    const dir = beat(
      latam,
      module({
        title: "In 2024 Peru led.",
        rows: [{ name: "Peru", value: 62.5 }, { name: "Haiti", value: 4.4 }],
        alt: "Peru: 62.5 %",
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should pass the complement of a drawn share", async () => {
    const dir = beat(
      latam,
      module({ title: "In 2024 Peru led.", rows: [{ name: "Peru", value: 62.5 }], alt: "Peru: 37.5 % left" }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should not let the complement of a share pass at another scale", async () => {
    const dir = beat(latam, module({ title: "In 2024 Peru led.", alt: "Lowest: Haiti (6 %), Guatemala (1 %)." }));
    expect(await renderTruth(dir)).toMatchObject([{ place: "Guatemala", expected: [51] }]);
  });

  it("should read a dated figure after a change verb as a reading", async () => {
    const dir = beat(cooking, module({ alt: "Indonesia rose from 6% in 2000 to 26% in 2024." }));
    expect(await renderTruth(dir)).toMatchObject([{ time: "2024", expected: [90] }]);
  });

  it("should pair figures said in one breath with places in the order named", async () => {
    const dir = beat(latam, module({ title: "In 2024 Haiti and Guatemala trailed, 6 % and 51 %; also 51 vs 6 (Guatemala, Haiti)." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should still flag a figure pair given in the wrong order", async () => {
    const dir = beat(latam, module({ title: "In 2024 Haiti and Guatemala trailed, 51 % and 6 %." }));
    expect(await renderTruth(dir)).toHaveLength(2);
  });

  it("should not pair by order when a member names its own place", async () => {
    const dir = beat(latam, module({ title: "In 2024 Haiti and Peru differ, 6 % versus 51 % in Guatemala." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should give a lower-case world average to the World row", async () => {
    const dir = beat(cooking, module({ title: "In 2024 Indonesia passed the world average of 75 %." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should give a figure set against another to the other place", async () => {
    const dir = beat(cooking, module({ title: "In 2024 Indonesia was above the World: 90 %, against 75 %." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should give a figure right after a compared place to that place", async () => {
    const dir = beat(latam, module({ title: "In 2024 Peru led, 87 %, ahead of Guatemala at 51 %." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should not read a figure for a label the table does not know", async () => {
    const dir = beat(latam, module({ title: "In 2024", alt: "Haiti: 6 %, Elsewhere: 33.3 %" }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should not give a figure to a place it is set against", async () => {
    const dir = beat(latam, module({ title: "In 2024 Peru led Haiti, against 87 % there." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should treat an aggregate framing a superlative as scope, not owner", async () => {
    const dir = beat(cooking, module({ title: "In 2024 Indonesia had the highest rate in the World, 90 %." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should not read a threshold as a reading", async () => {
    const dir = beat(latam, module({ subtitle: "In 2024 no country exceeds 94 %." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should pass a gain that is the change of the named place across its years", async () => {
    const dir = beat(latam, module({ subtitle: "Peru gained 54 % between the two dates." }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should pass a mean of a drawn column", async () => {
    const dir = beat(
      latam,
      module({ rows: [{ name: "Peru", value: 60 }, { name: "Haiti", value: 20.5 }], subtitle: "Average per country: 40.25 %" }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should not flag an unmatched share against a table of raw counts", async () => {
    const twh = yearly({ France: ["FRA", { 2024: 361.7 }], Germany: ["DEU", { 2024: 120.2 }] });
    const dir = beat(twh, module({ title: "In 2024 France led.", alt: "France: 67.7 % nuclear" }));
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should flag a raw-count figure that is another place's reading", async () => {
    const twh = yearly({ France: ["FRA", { 2024: 361.7 }], Germany: ["DEU", { 2024: 120.2 }] });
    const dir = beat(twh, module({ title: "In 2024 France led.", alt: "Germany: 361.7 TWh" }));
    expect(await renderTruth(dir)).toMatchObject([{ kind: "misattributed", place: "Germany", expected: [120.2] }]);
  });

  it("should read a beat whose module prints to stdout before its strings", async () => {
    const dir = beat(
      latam,
      `console.log("Haiti found");\n${module({ subtitle: "Access stalled at 12.5 %." })}`,
    );
    expect(await renderTruth(dir)).toHaveLength(1);
  });

  // sealed4-el-world-map (Qwen): "versus 91.9 per cent globally" was read as South Sudan's or Chad's and called invented.
  const access = yearly({
    "South Sudan": ["SSD", { 2024: 5.4 }],
    Chad: ["TCD", { 2024: 13.4 }],
    World: ["OWID_WRL", { 2024: 91.92648 }],
  });

  it("should give a figure its own words call global to the world row", async () => {
    const dir = beat(
      access,
      module({
        title: [
          "In 2024 South Sudan and Chad had the lowest share of people with access to electricity, 5.4 and 13.4 per cent, while 91.9 per cent of the world's people had it.",
          "South Sudan and Chad lag behind in electricity access — 5.4 and 13.4 per cent versus 91.9 per cent globally",
        ],
        gestures: [
          { do: "highlight", mark: "SSD", note: "South Sudan, lowest" },
          { do: "highlight", mark: "TCD", note: "Chad, second lowest" },
        ],
      }),
    );
    expect(await renderTruth(dir)).toEqual([]);
  });

  it("should still flag a figure called global that the world row does not hold", async () => {
    const dir = beat(
      access,
      module({
        title: "South Sudan and Chad lag behind in electricity access — 5.4 and 13.4 per cent versus 72.0 per cent globally",
        gestures: [
          { do: "highlight", mark: "SSD", note: "South Sudan, lowest" },
          { do: "highlight", mark: "TCD", note: "Chad, second lowest" },
        ],
      }),
    );
    expect((await renderTruth(dir)).map((d) => d.figure)).toEqual(["72.0 per cent"]);
  });
});
