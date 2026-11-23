import { describe, expect, it } from "bun:test";
import { sourceSpelling } from "../craft/_shared/place-labels.mjs";

const BUCHAREST = { lat: 44.43, lon: 26.1 };
const KYIV = { lat: 50.45, lon: 30.52 };

describe("sourceSpelling — a locator place left in the source's spelling on a non-English page", () => {
  // 2026-11-21 repair replay: 8 of 63 professor repairs only copied this exact value into a label. The kit knows it:
  // it prints the Natural Earth name and says so; a label the beat wrote otherwise stays its choice.
  it("should print the French name of a bare English exonym on a French page", () => {
    const places: unknown[] = ["Bucharest"];
    const rows = [{ name: "Bucharest", ...BUCHAREST }];
    sourceSpelling(places, rows, "fr");
    expect(places[0]).toEqual({ name: "Bucharest", label: "Bucarest" });
  });
  it("should draw the French name in the rows the kit prints", () => {
    const rows = [{ name: "Bucharest", ...BUCHAREST }];
    sourceSpelling(["Bucharest"], rows, "fr");
    expect(rows[0].name).toBe("Bucarest");
  });
  it("should say what it printed instead", () => {
    expect(sourceSpelling(["Bucharest"], [{ name: "Bucharest", ...BUCHAREST }], "fr")).toMatch(/"Bucharest" → "Bucarest"/);
  });
  // gx-locator static, 12B and Qwen3.5-9B, 2026-11-16: both wrote places: cities.map((c) => ({ name: c.name, label: c.name })).
  it("should replace a label that copies the source spelling", () => {
    const places = [{ name: "Bucharest", label: "Bucharest" }];
    sourceSpelling(places, [{ name: "Bucharest", ...BUCHAREST }], "fr");
    expect(places[0].label).toBe("Bucarest");
  });
  it("should translate every place in one pass", () => {
    const places: unknown[] = ["Kyiv", "Bucharest"];
    sourceSpelling(places, [{ name: "Kyiv", ...KYIV }, { name: "Bucharest", ...BUCHAREST }], "fr");
    expect(places).toEqual([{ name: "Kyiv", label: "Kiev" }, { name: "Bucharest", label: "Bucarest" }]);
  });
  it("should accept a label that is not the source spelling", () => {
    expect(sourceSpelling([{ name: "Kyiv", label: "Kiev" }], [{ name: "Kyiv", ...KYIV }], "fr")).toBeUndefined();
  });
  it("should accept the same place on an English page", () => {
    expect(sourceSpelling(["Bucharest"], [{ name: "Bucharest", ...BUCHAREST }], "en")).toBeUndefined();
  });
  it("should accept a place the table does not know", () => {
    expect(sourceSpelling(["Chisinau"], [{ name: "Chisinau", lat: 47.0, lon: 28.86 }], "fr")).toBeUndefined();
  });
  it("should accept a data name that is not the table's name for the nearby city", () => {
    expect(sourceSpelling(["Ilfov"], [{ name: "Ilfov", ...BUCHAREST }], "fr")).toBeUndefined();
  });
  it("should accept a page with no language", () => {
    expect(sourceSpelling(["Bucharest"], [{ name: "Bucharest", ...BUCHAREST }], null)).toBeUndefined();
  });
  // gx-locator web (the per-type kit, Qwen3.5-9B, 2026-11-16): its places print their name; no label field exists.
  it("should print the translated name when the kit prints names", () => {
    const places = [{ name: "Bucharest", ...BUCHAREST }];
    sourceSpelling(places, places, "fr", { printed: "name" });
    expect(places[0].name).toBe("Bucarest");
  });
  it("should accept a translated name when the kit prints names", () => {
    expect(sourceSpelling([{ name: "Bucarest", ...BUCHAREST }], [{ name: "Bucarest", ...BUCHAREST }], "fr", { printed: "name" })).toBeUndefined();
  });
});
