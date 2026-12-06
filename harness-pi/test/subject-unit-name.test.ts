// sealed6-gr-summer-maxima run 10 (12B, 2026-12-06): the web dot strip refused subject "Καλαμάτα" as "not a unit's
// name", with no next step, over units data.json spells in Latin ("Kalamata"). The subject is that unit, spelled in
// the story's language; any other name is refused with the units' names.
import { describe, expect, it } from "bun:test";
import { subjectUnit } from "../craft/_shared/guards.mjs";

const units = [{ name: "Kalamata" }, { name: "Larissa" }, { name: "Hellinikon (Athens)" }];

describe("the unit a subject names", () => {
  it("should find the unit a Greek spelling names", () => {
    expect(subjectUnit(units, "Καλαμάτα")?.name).toBe("Kalamata");
  });
  it("should name the units when the subject is none of them", () => {
    expect(() => subjectUnit(units, "Patra")).toThrow(/subject "Patra" is not a unit's name: the units are Kalamata, Larissa, Hellinikon \(Athens\)/);
  });
});
