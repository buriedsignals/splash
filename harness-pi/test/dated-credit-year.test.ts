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
