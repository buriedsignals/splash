import { describe, expect, it } from "bun:test";
import { readPoints, timeModel, validateTime } from "../craft/_shared/gesture-family-time.mjs";

const points = readPoints([
  ["France", [2.95, 1.86, 1.89, 1.64]],
  ["Italie", [2.49, 1.74, 1.26, 1.18]],
].flatMap(([series, values]) => [1950, 1979, 2000, 2023].map((t, k) => ({ series, t, value: (values as number[])[k] }))));
const claim = {
  takeaway: "La France garde depuis 1950 une fécondité supérieure à celle de l'Italie : 1,64 enfant par femme en 2023, contre 1,18.",
  subject: "La France",
  entity: "France",
};

// sealed2-fr-france-italie seeded, Qwen3.5-9B on Osaurus (2026-11-26): a trace written on "1979" names both series;
// the refusal offered "France", which drops the year the model meant, and the model wrote "1979" again, three renders.
describe("a trace written on a time that every series reads", () => {
  it("should trace the claim's series up to that time", () => {
    const v = validateTime({ gestures: [{ do: "trace", mark: "1979" }], model: timeModel({ variant: "line", points }), format: "scrolly", claim });
    expect(v.gestures[0].mark).toBe("1979 · France");
  });
});

// Same run, next render: a name written on "1950" was offered "2023 · France" — the last reading, not the year written.
describe("a name written on a time that every series reads", () => {
  it("should name the claim's series' reading at that time", () => {
    const v = validateTime({ gestures: [{ do: "name", mark: "1950" }], model: timeModel({ variant: "line", points }), format: "scrolly", claim });
    expect(v.gestures[0].mark).toBe("1950 · France");
  });
});

// Same story, next run: a name on "2023" noted "2023 : France 1,64, Italie 1,20"; once the harness named France's
// reading, the figure check took Italie's 1,20 for a slip and wrote France's rank, "1,00", into the note.
describe("a name whose note states every series' reading at its time", () => {
  it("should keep the other series' reading, which the picture draws at that time", () => {
    const v = validateTime({ gestures: [{ do: "name", mark: "2023", note: "2023 : France 1,64, Italie 1,18" }], model: timeModel({ variant: "line", points }), format: "scrolly", claim });
    expect(v.gestures[0].note).toBe("2023 : France 1,64, Italie 1,18");
  });
});

// Same run: a compare on ["2023", "1979"] lays four readings; the refusal offered France against Italie in 2023, which
// drops the years the model meant to set apart.
describe("a compare written on two times that every series reads", () => {
  it("should compare the claim's series' readings at those two times", () => {
    const v = validateTime({ gestures: [{ do: "compare", marks: ["2023", "1979"] }], model: timeModel({ variant: "line", points }), format: "scrolly", claim });
    expect(v.gestures[0].marks).toEqual(["2023 · France", "1979 · France"]);
  });
});
