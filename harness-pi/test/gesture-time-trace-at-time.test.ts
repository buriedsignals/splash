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
