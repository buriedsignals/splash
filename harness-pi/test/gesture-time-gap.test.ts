// Gaps are not zeros (plan U7, R5). sealed5-us-nevada-spike (12B, 2026-11-29): data.csv holds an empty October 2025
// cell for every state; the beat read it with Number(r[col]), so the video drew Nevada and California at 0% that month.
import { describe, expect, it } from "bun:test";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  readPoints,
  timeModel,
} from "../craft/_shared/gesture-family-time.mjs";
import { refuseGapAsZero } from "../craft/_shared/gesture-time-run.mjs";

const story = (columns: string[], rows: unknown[][]) => {
  const here = mkdtempSync(join(tmpdir(), "time-gap-"));
  writeFileSync(
    join(here, "data.json"),
    JSON.stringify({ columns: columns.map((name) => ({ name })), rows }),
  );
  return here;
};
const LONG = story(
  ["entity", "code", "month", "unemployment_rate"],
  [
    ["Nevada", "US-NV", "2025-09", 5.2],
    ["Nevada", "US-NV", "2025-10", null],
    ["Nevada", "US-NV", "2025-11", 5.2],
    ["Utah", "US-UT", "2025-09", 0],
    ["Utah", "US-UT", "2025-11", 3.1],
  ],
);
const at = (series: string, t: string, value: number) => ({ series, t, value });
const message = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as Error).message;
  }
  return "";
};

describe("refuseGapAsZero", () => {
  it("should refuse a 0 drawn where data.json's cell is empty, naming the time", () => {
    const points = readPoints([
      at("Nevada", "2025-09", 5.2),
      at("Nevada", "2025-10", 0),
      at("Nevada", "2025-11", 5.2),
    ]);
    expect(message(() => refuseGapAsZero(points, LONG))).toContain("2025-10");
  });

  it("should refuse a 0 drawn at a time data.json holds no row for", () => {
    const points = readPoints([
      at("Utah", "2025-09", 0),
      at("Utah", "2025-10", 0),
      at("Utah", "2025-11", 3.1),
    ]);
    expect(message(() => refuseGapAsZero(points, LONG))).toContain("2025-10");
  });

  it("should pass a 0 data.json holds", () => {
    const points = readPoints([
      at("Utah", "2025-09", 0),
      at("Utah", "2025-11", 3.1),
    ]);
    expect(() => refuseGapAsZero(points, LONG)).not.toThrow();
  });

  it("should refuse an empty cell drawn as 0 in a wide table, one column per series", () => {
    const wide = story(
      ["year", "Nevada", "Utah"],
      [
        [2019, 4, 2.5],
        [2020, "", 5],
        [2021, 5.5, 2.7],
      ],
    );
    const points = readPoints([
      at("Nevada", "2019", 4),
      { series: "Nevada", t: 2020, value: 0 },
      at("Nevada", "2021", 5.5),
    ]);
    expect(message(() => refuseGapAsZero(points, wide))).toContain("2020");
  });
});

describe("a gap read as a gap", () => {
  it("should break the line and label it", () => {
    const points = readPoints([
      at("Nevada", "2025-09", 5.2),
      at("Nevada", "2025-10", Number.NaN),
      at("Nevada", "2025-11", 5.2),
    ]);
    const model = timeModel({ variant: "line", points, lang: "en" });
    expect([
      model.gaps.map((g: { keys: string[] }) => g.keys),
      model.gapLabel,
    ]).toEqual([[["2025-10"]], "no data"]);
  });
});

describe("the worked examples", () => {
  it("should read every cell null-safe, never with Number(r[...])", () => {
    const craft = join(import.meta.dirname, "..", "craft");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (
          (name === "beat.example.mjs" || name === "CONTRACT.md") &&
          readFileSync(path, "utf8").includes("Number(r[")
        )
          offenders.push(path.slice(craft.length + 1));
      }
    };
    walk(craft);
    expect(offenders).toEqual([]);
  });
});

describe("a contract that reads cells", () => {
  it("should define readingOf for the beat that copies it", async () => {
    const { contractText } = await import("../src/craft-kit.ts");
    const text = await contractText(join(import.meta.dirname, "..", "craft", "video", "lollipop"), "video");
    expect([text.includes("readingOf(r["), text.includes("const readingOf = (v) =>")]).toEqual([true, true]);
  });
});
