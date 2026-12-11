// The last words read wrong on sealed6's delivered pages, 2026-12-11: two names that are no Polish, a counted noun in
// the wrong case, an alt that puts the highest country above itself, and a share that counts up under two names.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { energyNameIn } from "../craft/_shared/energy-names.mjs";
import { bareLabel, countedLabel, restName } from "../craft/_shared/gesture-family-part.mjs";
import { applyStoryboard, trueExceed } from "../craft/_shared/guards.mjs";
import { stackFromBeat, validateStack } from "../craft/_shared/gesture-family-stack.mjs";
import { unitOnce } from "../craft/_shared/unit-twice.mjs";

describe("power sources on a page in another language", () => {
  it("should name hydro in Polish where the beat wrote Hidro", () => expect(energyNameIn("Hidro", "pl")).toBe("Woda"));
  it("should name other fossil fuels in Polish", () => expect(energyNameIn("Inne fossylne", "pl")).toBe("Inne kopalne"));
  it("should keep a name the language accepts", () => expect(energyNameIn("Hydro", "fr")).toBeUndefined());
  it("should keep an English page's own names", () => expect(energyNameIn("Coal", "en")).toBeUndefined());
  it("should rename a bridge's step and the gesture that marks it", () => {
    const dir = join(mkdtempSync(join(tmpdir(), "splash-energy-")), "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "..", "..", "STORYBOARD.md"), "---\nlanguage: pl\n---\n");
    const beat: any = { steps: [{ name: "Węgiel", value: -43 }, { name: "Hidro", value: -1 }], gestures: [{ do: "highlight", mark: "Hidro", note: "Hidro spadła" }] };
    applyStoryboard(beat, dir);
    expect([beat.steps[1].name, beat.gestures[0].mark, beat.gestures[0].note]).toEqual(["Woda", "Woda", "Woda spadła"]);
  });
});

describe("the count on the part that holds the rest", () => {
  it("should follow the noun in Polish, whose numbers govern its case", () => expect(restName(countedLabel("inni partnerzy", "pl"), { count: 219 })).toBe("inni partnerzy (219)"));
  it("should lead the noun in English", () => expect(restName(countedLabel("other partners", "en"), { count: 219 })).toBe("219 other partners"));
  it("should leave no mark of the count where none is printed", () => expect(bareLabel(countedLabel("inni partnerzy", "pl"))).toBe("inni partnerzy"));
});

describe("an alt that counts the places above a figure", () => {
  const rows = [{ value: 3850.5 }, { value: 1509.9 }, { value: 974.2 }];
  it("should say the highest place reaches its own reading", () => expect(trueExceed("12 countries. 1 exceed 3850.5 % — Kuwait", rows)).toBe("12 countries. 1 reaches 3850.5 % — Kuwait"));
  it("should read a figure written with its thousands apart", () => expect(trueExceed("1 country exceeds 3,850.5 %", rows)).toBe("1 country reaches 3,850.5 %"));
  it("should keep a count of places truly above", () => expect(trueExceed("2 exceed 1,000 %", rows)).toBe("2 exceed 1,000 %"));
});

describe("a card whose printer already writes the unit", () => {
  it("should print the unit once", () => expect(unitOnce("Türkiye: 48.3 % %, and 62.0 % % together")).toBe("Türkiye: 48.3 %, and 62.0 % together"));
  it("should keep a card that prints it once", () => expect(unitOnce("48.3 %, then 62.0 % of 12 TWh")).toBe("48.3 %, then 62.0 % of 12 TWh"));
});

describe("the flow video's share of the two largest", () => {
  it("should never hold a number that is not the share", async () => {
    const scene = await Bun.file(join(import.meta.dirname, "..", "craft/video/flow-map-route-and-origin-destination/scene.mjs")).text();
    expect(scene).not.toMatch(/topTwoShare \* /);
  });
});

describe("a comparison's corrected note on a bridge", () => {
  it("should be the note drawn, not only the one logged", () => {
    const stack = stackFromBeat(
      {
        opening: { name: "2015", value: 164.2 },
        steps: [{ name: "Węgiel", value: -43.2 }, { name: "Słońce", value: 19.5 }, { name: "Atom", value: 0 }, { name: "Pozostałe", value: 32.2 }],
        closing: { name: "2025", value: 172.7 },
      },
      "waterfall-bridge",
    );
    const out = validateStack({ gestures: [{ do: "reveal", note: "Zmiany" }, { do: "name", mark: "Węgiel", note: "Produkcja z węgla spadła o 43,2" }, { do: "compare", marks: ["Węgiel", "Słońce"], note: "Spadek z węgla: 62,7, wzrost ze słońca: 19,5" }], stack, format: "video", claim: { takeaway: "Produkcja z węgla spadła o 43,2 TWh, a ze słońca wzrosła o 19,5 TWh.", language: "pl" } });
    expect(out.gestures[2].note).toBe("Spadek z węgla: 43,2, wzrost ze słońca: 19,5");
  });
});
