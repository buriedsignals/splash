import { describe, expect, it } from "bun:test";
import { validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-fr-korea-lowest seeded (12B on Osaurus, 2026-11-26): the note "South Korea vs. 0.720" stated South Korea's own
// reading, and the compare's naming rule appended "(Saint Barthelemy)" after it — the video printed Saint Barthelemy's
// bar as 0.720 when it draws 0.801. The same rule had written "South Korea was 4.46 in 1970 (Macao)" a run before.
const ROWS = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.705 },
  { name: "South Korea", value: 0.721 },
  { name: "Saint Barthelemy", value: 0.801 },
  { name: "Taiwan", value: 0.865 },
];
const CLAIM = { takeaway: "Macao had the lowest fertility rate in the data.", unit: "children per woman" };
const named = (note: string) =>
  validateGestures({ gestures: [{ do: "compare", marks: ["Macao", "Saint Barthelemy"], note }], rows: ROWS, family: "length", format: "static", claim: CLAIM })
    .gestures[0].note;

describe("a compare's unnamed row named beside its own reading", () => {
  it("should state its reading again with its name when that reading is not the note's last word", () => {
    expect(named("0.80 there, 0.66 here")).toBe("0.80 there, 0.66 here (Saint Barthelemy 0.80)");
  });

  it("should state its reading with its name when the note never writes it", () => {
    expect(named("Macao at 0.66, the lowest")).toBe("Macao at 0.66, the lowest (Saint Barthelemy 0.80)");
  });

  it("should keep appending the name after a closing reading", () => {
    expect(named("vs. 0.80")).toBe("vs. 0.80 (Saint Barthelemy)");
  });
});
