import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { offMapPlaces } from "../src/map-coverage.ts";

// sealed-itu-online-extremes, Qwen3.5-9B (2026-11-24): the journalist chose a map for a takeaway about Burundi and the
// Gulf states; record_slot recorded it reachable, and the craft stage spent 70 minutes on a bubble map whose kits carry
// only Europe and its neighbours, until both kits stopped with exit 1.
const story = (csv: string) => {
  const dir = mkdtempSync(join(tmpdir(), "splash-coverage-"));
  mkdirSync(join(dir, "source"));
  writeFileSync(join(dir, "source", "data.csv"), csv);
  return dir;
};
const WORLD = story(
  [
    "entity,code,year,share",
    "Burundi,BDI,2024,8.6",
    "Bahrain,BHR,2024,100",
    "France,FRA,2024,87",
    "Sub-Saharan Africa,OWID_SSA,2024,37",
    '"Bolivia (Plurinational State of)",BOL,2024,70',
    "Czechia,CZE,2024,85",
  ].join("\n"),
);
const NAMES = story(["country,share", "Burundi,8.6", "Czechia,85", "Kosovo,80"].join("\n"));

describe("offMapPlaces", () => {
  it("should name a country the takeaway names that no local map kit carries", () => {
    expect(offMapPlaces(WORLD, ["In 2024 Burundi had the lowest share."])).toEqual(["Burundi"]);
  });

  it("should leave out a country the kits carry", () => {
    expect(offMapPlaces(WORLD, ["France stood at 87 per cent."])).toEqual([]);
  });

  it("should leave out an aggregate, which is no country of any map", () => {
    expect(offMapPlaces(WORLD, ["Sub-Saharan Africa stood at 37 per cent."])).toEqual([]);
  });

  it("should read a quoted cell with a comma inside", () => {
    expect(offMapPlaces(WORLD, ["Bolivia (Plurinational State of) stood at 70."])).toEqual(["Bolivia (Plurinational State of)"]);
  });

  it("should read every place the texts name, in the data's order", () => {
    expect(offMapPlaces(WORLD, ["From Burundi to Bahrain, with France between."])).toEqual(["Burundi", "Bahrain"]);
  });

  it("should judge a data with no code column by its names", () => {
    expect(offMapPlaces(NAMES, ["Burundi, Czechia and Kosovo."])).toEqual(["Burundi"]);
  });

  it("should leave out an aggregate in a data with no code column", () => {
    expect(offMapPlaces(story("country,share\nWorld,60\nSub-Saharan Africa,37"), ["The World stood at 60, Sub-Saharan Africa at 37."])).toEqual([]);
  });

  it("should not read a country inside a longer word", () => {
    expect(offMapPlaces(story("country,share\nNiger,20\nNigeria,40"), ["Nigeria stood at 40."])).toEqual(["Nigeria"]);
  });

  it("should name nothing when the story has no data", () => {
    expect(offMapPlaces(mkdtempSync(join(tmpdir(), "splash-coverage-")), ["Burundi."])).toEqual([]);
  });
});
