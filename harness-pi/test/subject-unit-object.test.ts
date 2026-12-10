// sealed6-gr-summer-maxima rerun (qwen3.5-9b, 2026-12-10): beat.mjs set subject to { name: "GR000016648", code:
// "GR000016648" }, a row-shaped object; the dot strip refused 'subject {"name":"GR000016648",…} is not a unit's name: the
// units are …, GR000016648, …', naming the very unit it refused. A subject given as a row reads its name.
import { describe, expect, it } from "bun:test";
import { subjectUnit } from "../craft/_shared/guards.mjs";

const units = ["GR000016641", "GR000016648", "GR000016716"].map((name) => ({ name }));

describe("a subject given as a row", () => {
  it("should name the unit its name spells", () => {
    expect(subjectUnit(units, { name: "GR000016648", code: "GR000016648" }).name).toBe("GR000016648");
  });
  it("should name the unit its code spells", () => {
    expect(subjectUnit(units, { name: "Larissa", code: "GR000016716" }).name).toBe("GR000016716");
  });
});
