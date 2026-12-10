// sealed6-gr-summer-maxima (qwen3.5-9b, 2026-12-10): the takeaway names Καλαμάτα, Λάρισα and το Ελληνικό; data.json writes
// the stations in Latin letters (Kalamata, Larissa, Hellinikon (Athens)). The claim guard read "names no drawn row" and
// refused every gesture on a station three times, until the same-failure stop. A name in another script names the row
// its transliteration spells, within an edit or two.
import { describe, expect, it } from "bun:test";
import { rowsNamedIn } from "../craft/_shared/gesture-core.mjs";

const rows = ["Corfu", "Hellinikon (Athens)", "Heraklion", "Kalamata", "Larissa", "Thessaloniki (Makedonia airport)"].map((name, i) => ({ name, value: 30 + i }));
const TAKEAWAY = "Το καλοκαίρι του 2024 η Καλαμάτα κατέγραψε την υψηλότερη μέγιστη θερμοκρασία ημέρας, 42,6 °C· η Λάρισα και το Ελληνικό είχαν την υψηλότερη διάμεσο, 36,4 °C.";

describe("a row named in another script", () => {
  it("should be found by its transliteration", () => {
    expect(rowsNamedIn(TAKEAWAY, rows).sort()).toEqual(["Hellinikon (Athens)", "Kalamata", "Larissa"]);
  });
  it("should be found in a Cyrillic text", () => {
    expect(rowsNamedIn("Самая высокая температура была в Каламате.", rows)).toEqual(["Kalamata"]);
  });
  it("should not name a row no word spells", () => {
    expect(rowsNamedIn("Η θερμοκρασία ανέβηκε παντού.", rows)).toEqual([]);
  });
});
