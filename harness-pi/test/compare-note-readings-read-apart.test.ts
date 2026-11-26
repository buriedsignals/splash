import { describe, expect, it } from "bun:test";
import { validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-fr-korea-lowest seeded (12B on Osaurus, 2026-11-26): a compare's note "The next lowest" stated no figure, and
// the core appended the readings at one decimal — "(Hong Kong 0.7, Macao 0.7)" for 0.717 and 0.662: the two readings the
// compare sets apart printed alike.
const rows = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.717 },
  { name: "South Korea", value: 0.72 },
  { name: "Taiwan", value: 0.87 },
  { name: "Niger", value: 6.06 },
];
const claim = { takeaway: "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data." };
const noted = (marks: string[], note = "The next lowest") =>
  validateGestures({
    gestures: [{ do: "highlight", marks: ["Macao", "Hong Kong", "South Korea"] }, { do: "compare", marks, note }, { do: "pull-back", mark: "Macao" }],
    rows,
    family: "length",
    format: "video",
    claim,
    repair: true,
  }).gestures[1].note;

describe("the readings appended to a compare's note", () => {
  it("should be printed at the decimals that set them apart", () => {
    expect(noted(["Hong Kong", "Macao"])).toBe("The next lowest (Hong Kong 0.72, Macao 0.66)");
  });

  it("should go as far as the readings' own decimals for two that are close", () => {
    expect(noted(["Hong Kong", "South Korea"])).toBe("The next lowest (Hong Kong 0.717, South Korea 0.720)");
  });

  it("should keep one decimal where one decimal already sets them apart", () => {
    expect(noted(["Macao", "Niger"])).toBe("The next lowest (Macao 0.7, Niger 6.1)");
  });
});
