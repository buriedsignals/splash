import { describe, expect, it } from "bun:test";
import { labelPrecision, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-fr-korea-lowest seeded (12B on Osaurus, 2026-11-26): the labels printed three decimals so 0.717 and 0.720
// read apart, and the compare's note said "Next lowest: 0.80 (Saint Barthelemy)" beside the label "0.801" — one reading
// at two precisions on one frame.
const rows = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.717 },
  { name: "South Korea", value: 0.72 },
  { name: "Saint Barthelemy", value: 0.801 },
  { name: "Taiwan", value: 0.87 },
];
const label = (v: number) => `${v.toFixed(3)} children per woman`;
const claim = { takeaway: "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data, all under 0.75 children per woman." };
const run = (note: string, format = label) =>
  validateGestures({
    gestures: [{ do: "highlight", marks: ["Macao", "Hong Kong", "South Korea"] }, { do: "compare", marks: ["Macao", "Saint Barthelemy"], note }, { do: "pull-back", mark: "Macao" }],
    rows,
    family: "length",
    format: "video",
    claim,
    repair: true,
    hooks: { refuse: labelPrecision(rows, format) },
  });
const noted = (note: string, format = label) => {
  let gestures: any[] = [{ do: "highlight", marks: ["Macao", "Hong Kong", "South Korea"] }, { do: "compare", marks: ["Macao", "Saint Barthelemy"], note }, { do: "pull-back", mark: "Macao" }];
  for (let i = 0; i < 6; i++) {
    try {
      strictly(() => validateGestures({ gestures, rows, family: "length", format: "video", claim, hooks: { refuse: labelPrecision(rows, format) } }));
      return gestures[1].note;
    } catch (e: any) {
      if (!e.fix?.set) throw e;
      gestures = gestures.map((g, j) => (j === e.fix.set.index ? { ...g, [e.fix.set.field]: e.fix.set.value } : g));
    }
  }
};

describe("a note's reading printed beside its value label", () => {
  it("should be written at the label's decimals", () => {
    expect(noted("Next lowest: 0.80 (Saint Barthelemy)")).toBe("Next lowest: 0.801 (Saint Barthelemy)");
  });

  it("should keep the note's decimal comma", () => {
    expect(noted("Juste après : 0,80 (Saint Barthelemy)", (v) => v.toFixed(3).replace(".", ","))).toBe("Juste après : 0,801 (Saint Barthelemy)");
  });

  it("should leave a reading already at the label's decimals", () => {
    expect(noted("Next lowest: 0.801 (Saint Barthelemy)")).toBe("Next lowest: 0.801 (Saint Barthelemy)");
  });

  // Asked of the hook alone: the core's own rules would rewrite these notes first.
  const hook = (note: string) => () => labelPrecision(rows, label)({ do: "compare", note }, { marks: [], index: 1 });
  it("should leave a figure two bars round to alike", () => {
    expect(hook("Hong Kong and South Korea both at 0.72")).not.toThrow();
  });

  it("should leave a bound", () => {
    expect(hook("All three under 0.80")).not.toThrow();
  });

  it("should offer the fix as safe", () => {
    expect(() => strictly(() => run("Next lowest: 0.80 (Saint Barthelemy)"))).toThrow(/value label prints 0\.801/);
  });
});

describe("the bar kits", () => {
  const { readFileSync } = require("node:fs");
  const src = (f: string) => readFileSync(new URL(`../craft/${f}`, import.meta.url), "utf8");
  it("should ask it on a still", () => {
    expect(src("static/bar-and-column.gestures/render-beat.mjs")).toContain("labelPrecision(beat.rows, beat.format)");
  });
  it("should ask it on the web", () => {
    expect(src("_shared/gesture-web.mjs")).toContain("labelPrecision(rows, (v) => String(format(v)))");
  });
  it("should ask it in a video, in the format as it stands", () => {
    expect(src("video/bar-and-column.gestures/render-beat.mjs")).toContain("labelPrecision(rows, (v) => valueText(v, format))");
  });
  it("should repair a video staged again in its drawn format", () => {
    expect(src("video/bar-and-column.gestures/render-beat.mjs")).toMatch(/format = copy\.format = drawn;\s*settle\(\);/);
  });
});

describe("a web page's note", () => {
  it("should print the reading at its label's decimals", async () => {
    const { stageWeb } = await import("../craft/_shared/gesture-web.mjs");
    const out = stageWeb({
      gestures: [{ do: "highlight", marks: ["Macao"] }, { do: "compare", marks: ["Macao", "Saint Barthelemy"], note: "Next lowest: 0.80 (Saint Barthelemy)" }],
      rows,
      claim,
      format: (v: number) => v.toFixed(3),
      repair: true,
    });
    expect(out.valid.find((g: any) => g.do === "compare")?.note).toBe("Next lowest: 0.801 (Saint Barthelemy)");
  });
});

describe("a reading two bars round to alike", () => {
  it("should be read as the gesture's own bar's", () => {
    const run = (note: string) => () => labelPrecision(rows, label)({ do: "compare", note }, { marks: ["Hong Kong", "Macao"], index: 1 });
    expect(run("The next lowest (Hong Kong 0.72, Macao 0.66)")).toThrow(/write "The next lowest \(Hong Kong 0\.717, Macao 0\.662\)"/);
  });
});
