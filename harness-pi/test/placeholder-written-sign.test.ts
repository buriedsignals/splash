// sealed6-pl-mix-change (qwen3.5-9b, 2026-12-10): note "−{value:Coal} TWh" over coal's −43.2 printed "−−43,2 TWh". A sign
// written before a placeholder states its direction: when it agrees with the reading, the reading's own sign is not
// printed again; when it does not, the note is refused with the sign dropped.
import { describe, expect, it } from "bun:test";
import { bindPlaceholders } from "../craft/_shared/gesture-core.mjs";

const rows = [{ name: "Węgiel", value: -43.186 }, { name: "Słońce", value: 19.5 }];
const claim = { language: "pl", takeaway: "Spadek o 43,2 TWh i wzrost o 19,5 TWh." };
const note = (n: string, mark = "Węgiel") => bindPlaceholders([{ do: "name", mark, note: n }], rows, claim)[0].note;

describe("a sign written before a placeholder", () => {
  it("should not print a fall's minus twice", () => {
    expect(note("−{value:Węgiel} TWh")).toBe("−43,2 TWh");
  });
  it("should not print a rise's plus twice", () => {
    expect(note("+{delta:Słońce,Węgiel} TWh", "Słońce")).toBe("+62,7 TWh");
  });
  it("should refuse a plus written before a fall", () => {
    expect(() => note("+{value:Węgiel} TWh")).toThrow(/sign/);
  });
});

describe("a hyphen after a figure before a placeholder", () => {
  it("should be read as a range, not a sign", () => {
    expect(note("130-{value:Węgiel}")).toBe("130-−43,2");
  });
});
