// sealed6-pl-exports-partners (qwen3.5-9b, run 15): a Polish plate printed "102,9 Md USD" under a title of "102,9 mld
// USD": the compacted figure took the French word for a billion. It takes the story's own.
import { describe, expect, it } from "bun:test";
import { compactLarge } from "../craft/_shared/guards.mjs";

const raw = (v: number) => `${v.toFixed(1).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ")} USD`;

describe("a large figure compacted in the story's language", () => {
  it("should write billions as mld on a Polish plate", () => {
    expect(compactLarge(raw, "pl")(102929212719)).toBe("102,9 mld USD");
  });
  it("should write millions as Mio. on a German plate", () => {
    expect(compactLarge(raw, "de")(45800000)).toBe("45,80 Mio. USD");
  });
  it("should keep Md on a French plate", () => {
    expect(compactLarge(raw, "fr")(102929212719)).toBe("102,9 Md USD");
  });
});
