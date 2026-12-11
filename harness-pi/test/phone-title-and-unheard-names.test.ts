// sealed6-gr-summer-maxima web, Qwen3.5-9B (2026-12-11): the page rendered and failed on the phone alone. The
// journalist's title took nine lines at 32 px of an 812 px window, and the student cut its own words five times. Beside
// it, "η Κάλυμνος έχει λιγότερες" — an island no source of the story names — and "διάμεση 36,4: 36,4 °C" passed every check.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as core from "../craft/_shared/gesture-core.mjs";
import * as guards from "../craft/_shared/guards.mjs";
import { LANGUAGES, readerString } from "../craft/_shared/reader-strings.mjs";
import * as typefaces from "../../shared/design-base/typefaces.mjs";
import * as web from "../craft/_shared/phone-title.mjs";

const { phoneTitleStep } = web as any;
const { applyStoryboard } = guards as any;
const { bindPlaceholders } = core as any;
const LONG = "Το καλοκαίρι του 2024 η Καλαμάτα κατέγραψε την υψηλότερη μέγιστη θερμοκρασία ημέρας, 42,6 °C· η Λάρισα και το Ελληνικό είχαν την υψηλότερη διάμεσο, 36,4 °C.";
const direction = (phone?: number) => ({ id: "creme", registers: { display: { size: 32, ...(phone ? { phone } : {}) } } });

describe("the title's size on a phone", () => {
  it("should step a nine-line title down", () => {
    const { phone } = phoneTitleStep(direction(), LONG).registers.display;
    expect(phone).toBeGreaterThanOrEqual(20);
    expect(phone).toBeLessThanOrEqual(23);
  });
  it("should leave a short title at the direction's size", () => {
    expect(phoneTitleStep(direction(), "Rice leads on land use").registers.display.phone).toBeUndefined();
  });
  it("should keep the direction's own phone size when it is smaller", () => {
    expect(phoneTitleStep(direction(20.5), LONG).registers.display.phone).toBeLessThanOrEqual(20.5);
  });
  it("should not write on the direction it was given", () => {
    const d = direction();
    phoneTitleStep(d, LONG);
    expect((d.registers.display as any).phone).toBeUndefined();
  });
});

function story(language: string, limits: string) {
  const root = mkdtempSync(join(tmpdir(), "unheard-"));
  const here = join(root, "beats", "1");
  mkdirSync(here, { recursive: true });
  mkdirSync(join(root, "source"));
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "${LONG}"\nlanguage: "${language}"\nlimits: "none"\n---\n`);
  writeFileSync(join(root, "source", "article.md"), "Σταθμοί της Ελλάδας: Λάρισα, Ελληνικό, Καλαμάτα.");
  writeFileSync(join(here, "data.json"), JSON.stringify({ columns: [{ name: "entity", type: "text" }, { name: "v", type: "number" }], rows: [["Larissa", 1], ["Corfu", 2]] }));
  const beat = { title: LONG, limits: [limits], source: "NOAA", rows: [{ name: "Larissa", value: 1 }, { name: "Corfu", value: 2 }] };
  applyStoryboard(beat, here);
  return [beat.limits].flat()[0];
}

describe("a standfirst sentence naming what no source names", () => {
  it("should not print an island the story never mentions", () => {
    expect(story("el", "Κάθε ημέρα είναι ένα σημείο. Στο νησί η Κάλυμνος έχει λιγότερες.")).toBe("Κάθε ημέρα είναι ένα σημείο.");
  });
  it("should keep a sentence whose name the article inflects otherwise", () => {
    const said = "Κάθε ημέρα είναι ένα σημείο. Οι σταθμοί είναι στην Ελλάδα και στη Λάρισα.";
    expect(story("el", said)).toBe(said);
  });
  it("should keep a country, an acronym and a month", () => {
    const said = "Each day is one dot. Daily readings from Greece and the EU in June.";
    expect(story("en", said)).toBe(said);
  });
  it("should keep a people and a declined month", () => {
    const said = "Each day is one dot. One ring is Polish exports.";
    expect(story("en", said)).toBe(said);
    const el = "Κάθε ημέρα είναι ένα σημείο. Μετρήσεις έως τον Σεπτέμβριο, με την Πολωνία.";
    expect(story("el", el)).toBe(el);
  });
  it("should read nothing into German nouns", () => {
    const said = "Jeder Tag ist ein Punkt. Jede Box zeigt die Werte einer Station.";
    expect(story("de", said)).toBe(said);
  });
});

describe("a figure written again beside its placeholder", () => {
  const rows = [{ name: "Larissa", value: 36.4 }, { name: "Corfu", value: 35.2 }];
  const note = (text: string) => bindPlaceholders([{ do: "annotate", mark: "Larissa", note: text }], rows, { takeaway: LONG, language: "el" })[0].note;
  it("should print once", () => {
    expect(note("διάμεση {value}: 36,4 °C")).toBe("διάμεση 36,4 °C");
  });
  it("should print another figure beside it", () => {
    expect(note("{value}: 36,45 °C")).toBe("36,4: 36,45 °C");
  });
});

describe("the box plot's key", () => {
  it("should exist in every page language", () => {
    for (const l of LANGUAGES) expect(readerString("boxKey", l).length).toBeGreaterThan(40);
  });
});

// Run 6's page (2026-12-11): "Λάρισα διάμεσος 36.4." beside "35,0", and an eyebrow set "ΚΑΙ" in the page's face and
// "ΡΟΣ" in a fallback: the cut held the letters of "Καιρός", not the capitals the stylesheet draws.
describe("run 6's page", () => {
  it("should print a decimal comma before a sentence's full stop", () => {
    const root = mkdtempSync(join(tmpdir(), "comma-"));
    const here = join(root, "stories", "s", "beats", "1");
    mkdirSync(here, { recursive: true });
    writeFileSync(join(root, "stories", "s", "STORYBOARD.md"), `---\ntakeaway: "Η Λάρισα είχε διάμεσο 36,4 °C."\nlanguage: el\n---\n`);
    const beat = { title: "t", source: "s", note: "Λάρισα διάμεσος 36.4. Στις 1.2.2024" };
    applyStoryboard(beat, here);
    expect(beat.note).toBe("Λάρισα διάμεσος 36,4. Στις 1.2.2024");
  });
  it("should print a reading's decimal comma though the data holds the same figure", () => {
    const root = mkdtempSync(join(tmpdir(), "comma-"));
    const here = join(root, "stories", "s", "beats", "1");
    mkdirSync(here, { recursive: true });
    writeFileSync(join(root, "stories", "s", "STORYBOARD.md"), `---\ntakeaway: "Η Λάρισα είχε διάμεσο 36,4 °C."\nlanguage: el\n---\n`);
    writeFileSync(join(here, "data.json"), JSON.stringify({ columns: [{ name: "t" }], rows: [[36.4]] }));
    const beat = { title: "t", source: "s", format: (v: number) => v.toFixed(1) };
    applyStoryboard(beat, here);
    expect(beat.format(36.4)).toBe("36,4");
  });
  it("should cut a face with the capitals a stylesheet draws", () => {
    const { capitalsOf } = typefaces as any;
    const caps = capitalsOf("Καιρός · météo");
    for (const c of "ΡΟΣMETOÉ") expect(caps).toContain(c);
  });
});
