import { describe, expect, it } from "bun:test";
import { withoutStrayQuoteLine } from "../src/stray-quote.ts";

// sealed6-gr-summer-maxima web (12B, 2026-12-03): beat.mjs ended on a line holding one backtick after its closing "};".
// The refusal named the line and the fix; the 12B spent its fifteen minutes elsewhere and the beat never rendered.
// A lone quote line whose removal makes the module parse is the harness's to drop, with no turn of the model.
const BEAT = 'export default {\n  title: "Το καλοκαίρι του 2024",\n  alt: (d) => `${d}`,\n};\n';

describe("a line holding only a stray quote", () => {
  it("should be dropped when the module then parses", () => {
    expect(withoutStrayQuoteLine(`${BEAT}\`\n`)).toEqual({ source: BEAT, line: 5 });
  });
  it("should leave a module that parses as written", () => {
    expect(withoutStrayQuoteLine(BEAT)).toBeUndefined();
  });
  it("should leave a module another error breaks", () => {
    expect(withoutStrayQuoteLine(`${BEAT}const x = ;\n\`\n`)).toBeUndefined();
  });
});
