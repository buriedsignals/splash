// sealed6-pl-exports-partners (Qwen3.5-9B, run 9, 2026-12-10): the web page's body rule, written from
// dominantFontStack, read `font-family: Source Sans 3;`. An unquoted family must be identifiers and "3" is a number,
// so the browser dropped the declaration and unstyled words fell to Times. The stack it returns is valid CSS.
import { describe, expect, it } from "bun:test";
import { dominantFontStack } from "../../shared/design-base/typefaces.mjs";

describe("the body's font stack read off the markup", () => {
  it("should quote a family whose name ends in a number", () => {
    expect(dominantFontStack('<text font-family="Source Sans 3, sans-serif">a</text>')).toBe('"Source Sans 3", sans-serif');
  });
  it("should leave a stack already quoted as written", () => {
    expect(dominantFontStack('<text font-family="&quot;Open Sans&quot;, Helvetica">a</text>')).toBe('"Open Sans", Helvetica');
  });
});
