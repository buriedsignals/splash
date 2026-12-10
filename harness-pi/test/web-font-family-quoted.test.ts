// sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-10): the page's body rule read `font-family: Source Sans 3;`. An
// unquoted family must be identifiers and "3" is a number, so the browser dropped the rule and every word the
// components do not style (controls, notes, tooltip) fell to Times: verify-web refused the page six times. Any house
// face with a digit in its name (Source Sans 3, Source Serif 4) did this.
import { describe, expect, it } from "bun:test";
import { quoteFontFamilies } from "../craft/_shared/font-quote.mjs";

describe("a font-family a browser would drop", () => {
  it("should quote a family whose name holds a number", () => {
    expect(quoteFontFamilies("body {\n  font-family: Source Sans 3;\n}")).toBe('body {\n  font-family: "Source Sans 3";\n}');
  });
  it("should leave a stack whose families are already quoted or identifiers", () => {
    const css = 'p { font-family: "Source Serif 4", Helvetica, sans-serif; }';
    expect(quoteFontFamilies(css)).toBe(css);
  });
  it("should quote only the family that needs it in a stack", () => {
    expect(quoteFontFamilies("a { font-family: Source Serif 4, Georgia, serif }")).toBe('a { font-family: "Source Serif 4", Georgia, serif }');
  });
  it("should leave a style attribute's encoded stack as written", () => {
    const html = '<p style="font-family:&quot;Source Serif 4&quot;, Helvetica, sans-serif;font-size:13px">';
    expect(quoteFontFamilies(html)).toBe(html);
  });
});
