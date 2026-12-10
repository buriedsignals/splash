// sealed6-pl-mix-change (qwen3.5-9b, 2026-12-10): a reveal over every step wrote note "{value} TWh" — the first mark's
// reading, coal's — and the next gesture named coal with the same figure; the video printed "−43,2 TWh" twice. {value}
// with no row on a gesture over several marks reads nobody in particular, and a note an earlier gesture already
// printed says nothing new.
import { describe, expect, it } from "bun:test";
import { bindPlaceholders } from "../craft/_shared/gesture-core.mjs";

const rows = [{ name: "Węgiel", value: -43.186 }, { name: "Słońce", value: 19.5 }, { name: "Wiatr", value: 12 }];
const claim = { language: "pl", takeaway: "Spadek o 43,2 TWh i wzrost o 19,5 TWh." };

describe("a {value} with no row on a gesture over several marks", () => {
  it("should be refused", () => {
    expect(() => bindPlaceholders([{ do: "reveal", marks: ["Węgiel", "Słońce", "Wiatr"], note: "{value} TWh" }], rows, claim)).toThrow(/acts on 3 marks/);
  });
  it("should still read a single mark's value", () => {
    expect(bindPlaceholders([{ do: "name", mark: "Słońce", note: "{value} TWh" }], rows, claim)[0].note).toBe("19,5 TWh");
  });
});
