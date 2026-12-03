import { describe, expect, it } from "bun:test";
import { asId, closedCode, isAffirmative, isNegative, namesCode } from "../src/closed-answers.ts";
import { isUnsure } from "../src/closed-answers.ts";
import { assertJournalistOwns, formatCode } from "../src/tools/storyboard.ts";

// sealed6-pl-mix-change (12B, 2026-12-02): the journalist answered the format "Wideo.", the tool asked for their exact
// words, then refused them as "none of static, web, video or scrolly" — and refused the model's "video" as a rewording.
// Every closed answer was read in English and French only; sealed6 is the first set written in Polish and Greek.
describe("a closed answer in the journalist's language", () => {
  const cases: Array<[string, string, string]> = [
    ["format", "Wideo.", "video"],
    ["format", "Interaktywny web.", "web"],
    ["format", "Διαδραστικό web.", "web"],
    ["format", "Scrollytelling.", "scrolly"],
    ["format", "Vidéo.", "video"],
    ["format", "Statyczny.", "static"],
    ["format", "Στατικό.", "static"],
    ["format", "Βίντεο.", "video"],
    ["size", "Pionowy.", "portrait"],
    ["size", "Poziomy.", "landscape"],
    ["size", "Τετράγωνο.", "square"],
    ["size", "Οριζόντιο.", "landscape"],
    ["size", "Paysage.", "landscape"],
    ["medium", "Wykres.", "chart"],
    ["medium", "Ένα γράφημα.", "chart"],
    ["medium", "Ένας χάρτης.", "map"],
    ["medium", "Mapa.", "map"],
    ["producer", "Na miarę.", "custom"],
    ["producer", "Κατά παραγγελία.", "custom"],
    ["producer", "Custom.", "custom"],
    ["producer", "Datawrapper.", "datawrapper"],
  ];
  for (const [field, words, code] of cases)
    it(`should read ${JSON.stringify(words)} as the ${field} ${code}`, () => {
      expect(closedCode(field, words)).toBe(code);
    });
  it("should read no closed answer in a sentence about something else", () => {
    expect(closedCode("size", "Animacja otwiera tekst.")).toBeUndefined();
  });
  it("should read Polish and Greek assent", () => {
    expect(["Tak.", "Tak, zatwierdzone.", "Ναι.", "Ναι, εγκρίνεται."].every(isAffirmative)).toBe(true);
  });
  it("should read Polish and Greek refusal", () => {
    expect(["Nie, dziękuję.", "Όχι, ευχαριστώ."].every(isNegative)).toBe(true);
  });
  it("should not read refusal as assent", () => {
    expect(["Nie, dziękuję.", "Όχι, ευχαριστώ.", "No, thank you."].some(isAffirmative)).toBe(false);
  });
});

describe("the storyboard's reading of a closed answer", () => {
  it("should code the journalist's Polish format", () => {
    expect(formatCode("Wideo.")).toBe("video");
  });
  it("should let the model record the code the journalist's own words name", () => {
    const d = { lastProposal: "", lastJournalist: "Wideo.", history: [] } as any;
    expect(() => assertJournalistOwns("format", "video", d)).not.toThrow();
  });
  it("should still refuse a code the journalist's words do not name", () => {
    const d = { lastProposal: "", lastJournalist: "Wideo.", history: [] } as any;
    expect(() => assertJournalistOwns("format", "static", d)).toThrow();
  });
});

describe("a claim shape in the journalist's language", () => {
  const cases: Array<[string, string]> = [
    ["Żadna z tych form: to zmiana w czasie, rozłożona na źródła.", "none"],
    ["Καμία από αυτές: είναι μια μεταβολή στον χρόνο, χρόνο με τον χρόνο.", "none"],
    ["To maksimum, dla kolumny exports_usd w 2024: Germany.", "maximum"],
    ["Είναι μέγιστο, για τη στήλη tmax_c το 2024: Kalamata.", "maximum"],
  ];
  for (const [answer, shape] of cases)
    it(`should read ${JSON.stringify(answer.slice(0, 24))} as naming ${shape}`, () => {
      expect(namesCode("shape", shape, answer)).toBe(true);
    });
});

// sealed6-pl-mix-change run 5 (12B, 2026-12-02): record_subject refused "produkcja-energii-z-węgla-vs-słońca" as no
// id, six times, and the step stopped. An id names a beat directory: its letters are spelled in ASCII by the harness.
describe("an id in the journalist's language", () => {
  it("should spell Polish letters in ASCII", () => {
    expect(asId("produkcja-energii-z-węgla-vs-słońca")).toBe("produkcja-energii-z-wegla-vs-slonca");
  });

  it("should spell Greek letters in Latin", () => {
    expect(asId("μέγιστες θερμοκρασίες")).toBe("megistes-thermokrasies");
  });
});

// sealed6-gr-summer-maxima run 6 (12B, 2026-12-03): "Δεν ξέρω." given twice was taken for an answer to record, and the
// harness told the model to record it as the chart type: the "I don't know" exemption read English only.
describe("an answer that leaves the question open", () => {
  it("should read I don't know in the stories' languages", () => {
    expect(["I don't know.", "Je ne sais pas.", "Nie wiem.", "Δεν ξέρω.", "No sé.", "Não sei.", "Ich weiß nicht.", "لا أعرف."].filter((a) => !isUnsure(a))).toEqual([]);
  });
  it("should not read a chosen type as unsure", () => {
    expect(isUnsure("Box plot.")).toBe(false);
  });
});

