// sealed3-ob-europe-map (12B and Qwen3.5-9B, static map, 2026-11-27): the reading said the class bounds were "printed
// below the map", copied from the kits' example, over a key the layout set left of the map.
import { describe, expect, it } from "bun:test";
import { keyNotPlaced } from "../craft/_shared/guards.mjs";

describe("a reading that places the map's key", () => {
  it("should name the key instead of placing it, in French", () => {
    expect(keyNotPlaced("Lecture : la couleur est une classe ; ses bornes sont imprimées sous la carte.")).toBe("Lecture : la couleur est une classe ; ses bornes sont imprimées dans la légende.");
  });
  it("should name the key instead of placing it, in English", () => {
    expect(keyNotPlaced(["Colour is a class; its bounds are printed below the map."])).toEqual(["Colour is a class; its bounds are printed in the key."]);
  });
  it("should leave a sentence that does not place the key", () => {
    expect(keyNotPlaced("Le tableau sous la carte porte les mêmes lectures.")).toBe("Le tableau sous la carte porte les mêmes lectures.");
  });
});

describe("a beat whose reading places the map's key", () => {
  it("should print the reading with the key named, whatever kit draws it", async () => {
    const { applyStoryboard } = await import("../craft/_shared/guards.mjs");
    const beat: any = { title: ["t"], limits: ["l"], reading: ["Colour is a class; its bounds are shown under the map."] };
    applyStoryboard(beat, "/nonexistent-beat-dir");
    expect(beat.reading).toEqual(["Colour is a class; its bounds are shown in the key."]);
  });
});
