import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { strictly, validateGestures, valueLabelEcho } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-rwanda-top seeded (12B on Osaurus, 2026-11-26): highlights on Cuba and Nicaragua printed the notes "Cuba
// 55.7 %" and "Nicaragua 55.0 %" beside the value labels "55.7 %" and "55.0 %" — each bar's reading said twice in a row.
const rows = [
  { name: "Rwanda", value: 63.8 },
  { name: "Cuba", value: 55.7 },
  { name: "Nicaragua", value: 55.0 },
  { name: "Bolivia", value: 50.8 },
];
const claim = { takeaway: "Rwanda had the highest share of women in parliament in 2025, 63.8 per cent, ahead of Cuba at 55.7 and Nicaragua at 55.0." };
const run = (gestures: object[], format = "static") =>
  validateGestures({ gestures, rows, family: "length", format, claim, hooks: { refuse: valueLabelEcho(rows, "per cent") } }).gestures;

describe("a bar's note that only restates its value label", () => {
  it("should be dropped, the highlight kept", () => {
    expect(run([{ do: "highlight", mark: "Rwanda" }, { do: "highlight", mark: "Cuba", note: "Cuba 55.7 %" }])[1]).toEqual(expect.objectContaining({ do: "highlight", note: undefined }));
  });

  it("should be offered as a safe fix", () => {
    expect(() => strictly(() => run([{ do: "highlight", mark: "Rwanda" }, { do: "highlight", mark: "Nicaragua", note: "Nicaragua: 55.0 per cent" }]))).toThrow(/value label/);
  });

  it("should keep a note that says more than the reading", () => {
    expect(run([{ do: "highlight", mark: "Rwanda", note: "Highest of all, 63.8 %" }])[0].note).toBe("Highest of all, 63.8 %");
  });

  it("should keep a note that names the reading in words", () => {
    expect(run([{ do: "highlight", mark: "Rwanda" }, { do: "highlight", mark: "Cuba", note: "Cuba second, 55.7 %" }])[1].note).toBe("Cuba second, 55.7 %");
  });
});

describe("the bar kits", () => {
  it("should drop the echo on the web", async () => {
    const { stageWeb } = await import("../craft/_shared/gesture-web.mjs");
    const out = stageWeb({ gestures: [{ do: "highlight", mark: "Rwanda" }, { do: "highlight", mark: "Cuba", note: "Cuba 55.7 %" }], rows, claim, repair: true });
    expect(JSON.stringify(out.valid)).not.toContain("Cuba 55.7 %");
  });
});

it("should be wired into the static bar kit", async () => {
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(new URL("../craft/static/bar-and-column.gestures/render-beat.mjs", import.meta.url), "utf8")).toMatch(/refuse: bothHooks\(valueLabelEcho\(beat\.rows/);
});

// sealed4-el-india-rise (Qwen3.5-9B, video, 2026-11-29): an annotate on "India (2024)" wrote the note "99.9%" beside a
// value label printing 99.9 — the video and the scrolly kits print every drawn bar's value and never asked the check.
describe("the bar kits that print every bar's value", () => {
  const india = [
    { name: "India (2024)", value: 99.9 },
    { name: "World (2024)", value: 92.4 },
    { name: "World (2000)", value: 73.1 },
    { name: "India (2000)", value: 60.3 },
  ];
  const rise = { takeaway: "The share of Indians with access to electricity rose from 60.3 per cent in 2000 to 99.9 per cent in 2024.", unit: "%" };
  const echo = [{ do: "highlight", mark: "India (2000)" }, { do: "annotate", mark: "India (2024)", note: "99.9%" }, { do: "pull-back", mark: null }];

  it("should drop the echo in a scrolly", async () => {
    const { stageScrolly } = await import("../craft/_shared/gesture-scrolly.mjs");
    const out = stageScrolly({ gestures: echo, rows: india, claim: rise, repair: true });
    expect(JSON.stringify(out.valid)).not.toContain("99.9%");
  });

  it("should ask it in a video", () => {
    const src = readFileSync(new URL("../craft/video/bar-and-column.gestures/render-beat.mjs", import.meta.url), "utf8");
    expect(src).toMatch(/refuse: bothHooks\(valueLabelEcho\(rows, beat\.unit \?\? ""\), labelPrecision\(rows, \(v\) => valueText\(v, format\)\)\)/);
  });
});
