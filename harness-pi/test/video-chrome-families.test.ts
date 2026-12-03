import { describe, expect, it } from "bun:test";
import { chromeFamilies } from "../craft/_shared/chrome-families.mjs";

// sealed6-pl-mix-change video (12B, 2026-12-03): the newsroom's faces are "Source Serif 4" and "Source Sans 3". A
// register handed Chrome `font-family: Source Sans 3` unquoted, which CSS refuses (a name part may not begin with a
// digit), so every run fell back to Times New Roman and the face check cancelled frame 89. Resvg, the still's
// rasteriser, reads the bare name, so only videos broke.
describe("the families a video hands Chrome", () => {
  const props = {
    registers: {
      axis: { fontFamily: "Source Sans 3", fontWeight: 500 },
      display: { fontFamily: "Inter", fontWeight: 700 },
      body: { fontFamily: '"Open Sans", Helvetica, sans-serif' },
    },
    title: { text: "Source Sans 3" },
  };
  it("should quote a family whose name Chrome cannot read bare", () => {
    expect(chromeFamilies(props).registers.axis.fontFamily).toBe('"Source Sans 3"');
  });
  it("should leave a stack that already quotes its family as written", () => {
    expect(chromeFamilies(props).registers.body.fontFamily).toBe('"Open Sans", Helvetica, sans-serif');
  });
  it("should touch no text that is not a family", () => {
    expect(chromeFamilies(props).title.text).toBe("Source Sans 3");
  });
});
