// sealed6-pl-exports-partners (Qwen3.5-9B, 2026-12-10): verify-web refused "Source Serif 4 400 italic really DRAWS"
// because the whole probe string measured 515.6 px in the face and 515.7 px in Helvetica italic. The face drew; the
// two totals met by chance. The check also weighs the glyphs one by one.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { drawsApart } from "../../shared/design-base/typefaces.mjs";

const root = join(import.meta.dirname, "../..");
describe("a face measured against its fallback", () => {
  it("should stand apart when its glyphs differ though the totals meet", () => {
    expect(drawsApart({ widthWithFirst: 515.6, widthWithoutFirst: 515.7, glyphsApart: 38.2 })).toBeGreaterThan(0.5);
  });
  it("should not stand apart when every glyph measures the same", () => {
    expect(drawsApart({ widthWithFirst: 515.6, widthWithoutFirst: 515.6, glyphsApart: 0 })).toBeLessThanOrEqual(0.5);
  });
  it("should be what verify-web decides both draw checks by", () => {
    expect(readFileSync(join(root, "skills/chart-web/scripts/verify-web.mjs"), "utf8").match(/const delta = drawsApart\(use\);/g)).toHaveLength(2);
  });
  it("should be measured by both probes", () => {
    expect(readFileSync(join(root, "shared/design-base/typefaces.mjs"), "utf8").match(/glyphsApart \+= Math\.abs/g)).toHaveLength(2);
  });
});
