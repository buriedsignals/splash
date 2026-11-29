import { describe, expect, it } from "bun:test";
import { isoDates } from "../src/tools/storyboard.ts";

// The stories are written in English, French, German, Spanish, Italian, Portuguese and Dutch: a day written in any of
// them is a day, not a bare year (sealed4-el-bangladesh-nigeria, 2026-11-29: "27 juillet 2026" read as 2026).
describe("isoDates", () => {
  it("should read a French day with an accented month", () => {
    expect(isoDates("mis à jour le 3 février 2026")).toEqual(["2026-02-03"]);
  });

  it("should read a French first of the month", () => {
    expect(isoDates("publié le 1er août 2025")).toEqual(["2025-08-01"]);
  });

  it("should read a German day with its ordinal point", () => {
    expect(isoDates("Stand: 4. März 2026")).toEqual(["2026-03-04"]);
  });

  it("should read a Spanish or Portuguese day joined by de", () => {
    expect(isoDates("actualizado el 27 de julio de 2026; atualizado em 5 de maio de 2025")).toEqual(["2026-07-27", "2025-05-05"]);
  });

  it("should read an Italian and a Dutch day", () => {
    expect(isoDates("aggiornato il 9 giugno 2026, bijgewerkt op 12 oktober 2025")).toEqual(["2026-06-09", "2025-10-12"]);
  });

  it("should still read English days in both orders", () => {
    expect(isoDates("7 July 2026 and July 8, 2026")).toEqual(["2026-07-07", "2026-07-08"]);
  });

  it("should not take a word that is no month for one", () => {
    expect(isoDates("12 mars 2026, 3 marches 2025, 4 jun 2024")).toEqual(["2026-03-12", "2024-06-04"]);
  });
});
