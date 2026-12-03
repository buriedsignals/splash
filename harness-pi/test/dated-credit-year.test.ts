import { describe, expect, it } from "bun:test";
import { datedCredit } from "../craft/_shared/guards.mjs";

// An as-of date can be a year only (the journalist credited "(2025)"); "données au 2025" is not French.
describe("a credit dated by a year only", () => {
  it("should say « données de 2025 » in French", () => {
    expect(datedCredit("Ember", "2025", "fr")).toBe("Ember · données de 2025");
  });

  it("should keep « données au 21/08/2026 » for a full date", () => {
    expect(datedCredit("Ember", "2026-08-21", "fr")).toBe("Ember · données au 21/08/2026");
  });

  it("should say « Stand: 2025 » in German", () => {
    expect(datedCredit("Ember", "2025", "de")).toBe("Ember · Stand: 2025");
  });
});

// sealed2-wp-europe-map (12B, Osaurus, 2026-11-25): "…; last updated 17 March 2026. · as of 2026-03-17" printed the
// date the journalist had already written into their credit a second time.
describe("a credit that already carries its full date", () => {
  it("should not add the date when the credit writes it in words", () => {
    expect(datedCredit("V-Dem (2026), processed by Our World in Data; last updated 17 March 2026.", "2026-03-17", "en")).toBe(
      "V-Dem (2026), processed by Our World in Data; last updated 17 March 2026.",
    );
  });

  it("should not add the date when a French credit writes it in words", () => {
    expect(datedCredit("Insee, mis à jour le 17 mars 2026", "2026-03-17", "fr")).toBe("Insee, mis à jour le 17 mars 2026");
  });

  it("should not add the date when the credit writes it in figures", () => {
    expect(datedCredit("Eurostat, 17/03/2026", "2026-03-17", "fr")).toBe("Eurostat, 17/03/2026");
  });

  it("should still date a credit that carries only the year", () => {
    expect(datedCredit("V-Dem (2026)", "2026-03-17", "en")).toBe("V-Dem (2026) · as of 2026-03-17");
  });
});

// sealed6-pl-mix-change video (12B, 2026-12-03): "Ember, Yearly Electricity Data (2026), pobrane 2 grudnia 2026. · as
// of 2026" closed a Polish plate: the year the credit already wrote, a second time, and in English.
describe("a credit in the stories' other languages", () => {
  it("should not add a year the credit already writes", () => {
    expect(datedCredit("Ember, Yearly Electricity Data (2026), pobrane 2 grudnia 2026.", "2026", "pl")).toBe(
      "Ember, Yearly Electricity Data (2026), pobrane 2 grudnia 2026.",
    );
  });
  it("should date a Polish credit in Polish", () => {
    expect(datedCredit("Ember", "2026-03-17", "pl")).toBe("Ember · stan na 17.03.2026");
  });
  it("should date a Greek credit in Greek", () => {
    expect(datedCredit("ΕΛΣΤΑΤ", "2025", "el")).toBe("ΕΛΣΤΑΤ · στοιχεία του 2025");
  });
});
