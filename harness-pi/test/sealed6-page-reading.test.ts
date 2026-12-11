// Read by eye on 2026-12-11, twelve delivered sealed6 pages scored "faithful": what they said beside the headline was
// false or lost on several. Each case below is the sentence a page printed.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as core from "../craft/_shared/gesture-core.mjs";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

const { rowsNamedIn, validateGestures } = core as any;
const beatDir = (front: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), "read-"));
  const here = join(root, "beats", "1");
  mkdirSync(here, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\n${Object.entries(front).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n`);
  return here;
};
const compare = (rows: any[], marks: string[], note: string, language: string) =>
  validateGestures({ gestures: [{ do: "compare", marks, note }], rows, family: "length", format: "static", claim: { takeaway: "", entity: marks[0], language } }).gestures[0].note;

describe("rows that are years, in a Greek card", () => {
  it("should name the year the card writes and no neighbour", () => {
    const years = Array.from({ length: 11 }, (_, i) => ({ name: String(2015 + i), value: 300 + i }));
    expect(rowsNamedIn("Το 2015, το δημόσιο χρέος ήταν 315,0 δισ. ευρώ.", years)).toEqual(["2015"]);
  });
});

describe("a compare that labels two figures", () => {
  const steps = [{ name: "Węgiel", value: -43.2 }, { name: "Słońce", value: 19.5 }];
  it("should give each label its own row's figure, not the gap between them", () => {
    expect(compare(steps, ["Węgiel", "Słońce"], "Spadek z węgla: 62,7, wzrost ze słońca: 19,5", "pl")).toBe("Spadek z węgla: 43,2, wzrost ze słońca: 19,5");
  });
  it("should accept a fall said without its sign", () => {
    expect(compare(steps, ["Węgiel", "Słońce"], "Spadek z węgla: 43,2, wzrost ze słońca: 19,5", "pl")).toBe("Spadek z węgla: 43,2, wzrost ze słońca: 19,5");
  });
  it("should keep a gap that is labelled as one", () => {
    expect(compare([{ name: "Spain", value: 119 }, { name: "France", value: 69 }], ["Spain", "France"], "Spain: 119, gap: 50", "en")).toContain("gap: 50");
  });
});

describe("a compare between two years", () => {
  const years = [{ name: "2015", value: 315 }, { name: "2025", value: 363 }];
  it("should state the span the two years make", () => {
    expect(compare(years, ["2015", "2025"], "Σε δεκαπενταετία, από 315 σε 363", "el")).toContain("Σε 10 χρόνια, από 315 σε 363");
  });
  it("should keep a span that is right", () => {
    expect(compare(years, ["2015", "2025"], "In a decade, from 315 to 363", "en")).toContain("In a decade");
  });
});

describe("a share followed by a fraction in words", () => {
  const said = (text: string) => {
    const beat: any = { title: "T", source: "S", cards: { second: () => text } };
    applyStoryboard(beat, beatDir({ takeaway: "Türkiye hosted 48 per cent.", language: "en" }));
    return beat.cards.second ? beat.cards.second() : undefined;
  };
  it("should drop the fraction when the share is not one", () => {
    expect(said("Together they account for 62.0 % — nearly half.")).toBe("Together they account for 62.0 %.");
  });
  it("should keep the fraction when the share is one", () => {
    expect(said("Türkiye hosts 48.3 %, nearly half.")).toContain("nearly half");
  });
});

describe("the alt text a beat writes", () => {
  const altOf = (alt: any, front: Record<string, string>) => {
    const beat: any = { title: front.takeaway, source: "S", alt };
    applyStoryboard(beat, beatDir(front));
    return typeof beat.alt === "function" ? beat.alt() : beat.alt;
  };
  const el = "Το χρέος της Ελλάδας αυξήθηκε κατά 48,0 δισ. ευρώ.";
  const pl = "Niemcy kupiły 27,1 % polskiego eksportu towarów.";
  it("should be the takeaway when it is in English on a Greek page", () => {
    expect(altOf("Waterfall chart of Greek public debt from 2015 to 2025.", { takeaway: el, language: "el" })).toBe(el);
  });
  it("should be the takeaway when it is in English on a Polish page", () => {
    expect(altOf(() => "Donut of Polish exports in 2024. Germany’s arc is in colour and it is 27,1 %.", { takeaway: pl, language: "pl" })).toBe(pl);
  });
  it("should stay when it is in the page's language", () => {
    const own = "Γράφημα του χρέους της Ελλάδας.";
    expect(altOf(own, { takeaway: el, language: "el" })).toBe(own);
  });
  it("should round a sum's floating-point tail", () => {
    expect(altOf(() => "Renewable (420.05199999999996 TWh).", { takeaway: "Hydro made 52.8 per cent.", language: "en" })).toBe("Renewable (420.052 TWh).");
  });
});

describe("the journalist's limits", () => {
  it("should be offered alone before the beat's short form, which leaves them out", () => {
    const named = "Withdrawal as a share of renewable freshwater. Israel stops in 2021.";
    const beat: any = { title: "T", source: "S", limits: ["Stress is measured for countries with data.", "Water stress in 2022."] };
    applyStoryboard(beat, beatDir({ takeaway: "Kuwait leads.", language: "en", limits: named }));
    expect(beat.limits).toEqual([`${named} Stress is measured for countries with data.`, named, "Water stress in 2022."]);
  });
});
