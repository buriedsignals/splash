// sealed6-gr-summer-maxima (2026-12-11): a Greek page printed "Kalamata" and "Thessaloniki (Makedonia airport)", the
// data's English names, under a Greek title. Countries followed the story's language; towns did not.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";
import * as locality from "../craft/_shared/locality-names.mjs";

const { localitiesIn } = locality as any;
const STATIONS = ["Corfu", "Larissa", "Hellinikon (Athens)", "Heraklion", "Thessaloniki (Makedonia airport)", "Kalamata"];
const STORY = "Η Λάρισα και το Ελληνικό ξεπέρασαν τους 36 βαθμούς. Η Καλαμάτα άγγιξε τους 42,6.";
const named = (names: string[], lang: string, story = "") => Object.fromEntries(localitiesIn(names, lang, story) ?? []);

describe("towns in the story's language", () => {
  it("should name every Greek station in Greek", () => {
    expect(named(STATIONS, "el", STORY)).toEqual({
      Corfu: "Κέρκυρα",
      Larissa: "Λάρισα",
      "Hellinikon (Athens)": "Ελληνικό (Αθήνα)",
      Heraklion: "Ηράκλειο",
      "Thessaloniki (Makedonia airport)": "Θεσσαλονίκη",
      Kalamata: "Καλαμάτα",
    });
  });
  it("should name none on a Greek page when one station has no Greek name", () => {
    expect(named(STATIONS, "el", "")).toEqual({});
  });
  it("should take the town of the country the other towns are in", () => {
    expect(named(["Athens", "Larissa"], "el").Athens).toBe("Αθήνα");
  });
  it("should name in French only the towns French writes otherwise", () => {
    expect(named(["Vienna", "Graz", "Paris"], "fr")).toEqual({ Vienna: "Vienne" });
  });
  it("should leave an English page as the data writes it", () => {
    expect(named(STATIONS, "en", STORY)).toEqual({});
  });
  it("should not read US states as towns", () => {
    expect(named(["New York", "Nevada", "Ohio", "Utah", "Texas", "Idaho", "Maine"], "fr")).toEqual({});
  });
  it("should not read countries as towns", () => {
    expect(named(["Luxembourg", "Belgium", "Mexico"], "pl")).toEqual({});
  });
});

describe("a beat whose rows are towns", () => {
  it("should name small multiples' panels as it names rows", () => {
    const root = mkdtempSync(join(tmpdir(), "towns-"));
    const here = join(root, "beats", "1");
    mkdirSync(here, { recursive: true });
    mkdirSync(join(root, "source"));
    writeFileSync(join(root, "source", "article.md"), STORY);
    writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "${STORY}"\nlanguage: "el"\n---\n`);
    const beat: any = { title: STORY, source: "NOAA", panels: STATIONS.map((name, i) => ({ name, series: [{ year: 2024, value: i }] })), thread: ["Larissa", "Corfu"], cards: ["Larissa leads"] };
    applyStoryboard(beat, here);
    expect([beat.panels[1].name, beat.panels[1].series[0].value, beat.thread]).toEqual(["Λάρισα", 1, ["Λάρισα", "Κέρκυρα"]]);
  });

  it("should print the story's names in its rows, its marks and its notes", () => {
    const root = mkdtempSync(join(tmpdir(), "towns-"));
    const here = join(root, "beats", "1");
    mkdirSync(here, { recursive: true });
    mkdirSync(join(root, "source"));
    writeFileSync(join(root, "source", "article.md"), STORY);
    writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "${STORY}"\nlanguage: "el"\n---\n`);
    const beat: any = { title: STORY, source: "NOAA", rows: STATIONS.map((name, i) => ({ name, value: i })), gestures: [{ do: "annotate", mark: "Larissa", note: "Larissa {value:Larissa}" }] };
    applyStoryboard(beat, here);
    expect([beat.rows[1].name, beat.gestures[0].mark, beat.gestures[0].note]).toEqual(["Λάρισα", "Λάρισα", "Λάρισα {value:Λάρισα}"]);
  });
});
