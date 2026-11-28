import { beforeAll, describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// gx-contour-isoline web (Qwen3.5-9B, mvq63): the per-type web kit measured the claim on its own 7 km raster
// (median 132.50 → "133", deepest 681.41 → "681") while every other contour kit measures it on the 6 km LAEA
// grid (131.73 → "132", 681.81 → "682"), the figures the takeaway carries. The title had to say 132 and the
// field said 133: no beat could pass. One story, one figure in every format.

const HARNESS = resolve(import.meta.dirname, "..");
const WEB = join(HARNESS, "craft", "web", "contour-isoline");
const STATIC = join(HARNESS, "craft", "static", "contour-isoline");
const table = JSON.parse(
  readFileSync(
    join(
      HARNESS,
      "eval",
      "seeds",
      "gx-contour-isoline",
      "beats",
      "1",
      "data.json",
    ),
    "utf8",
  ),
);
const CODE = table.columns.findIndex(
  (c: { name: string }) => c.name === "code",
);
const study = table.rows
  .map((r: string[]) => r[CODE])
  .filter((c: string) => c !== "RUS");

// A beat folder as the run lays it out: the kit, then craft/_shared over it.
const beatOf = (kit: string) => {
  const at = mkdtempSync(join(tmpdir(), "contour-claim-"));
  for (const src of [kit, join(HARNESS, "craft", "_shared")])
    for (const f of readdirSync(src)) cpSync(join(src, f), join(at, f), { recursive: true });
  return at;
};

describe("the web contour kit's claim figures", () => {
  let web: { median: number; deepest: number };
  let fixed: { median: number; deepest: number };
  beforeAll(async () => {
    const webAt = beatOf(WEB);
    const staticAt = beatOf(STATIC);
    web = (await import(join(webAt, "field.mjs"))).measureSeaDistance(webAt, {
      study,
    });
    fixed = (await import(join(staticAt, "field.mjs"))).measureSeaDistance(
      staticAt,
      { study },
    );
  }, 60000);

  it("should measure the median the static kit measures", () => {
    expect(web.median).toBe(fixed.median);
  });

  it("should measure the deepest point the static kit measures", () => {
    expect(web.deepest).toBe(fixed.deepest);
  });

  it("should carry the static kit's measurement byte for byte", () => {
    expect(readFileSync(join(WEB, "sea-distance.mjs"), "utf8")).toBe(
      readFileSync(join(STATIC, "field.mjs"), "utf8"),
    );
  });
});
