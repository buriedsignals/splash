import { describe, expect, it } from "bun:test";
import { validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed3-ob-pacific-top (12B on Osaurus, web, 2026-11-27): a compare's note "75.8% vs 45.3%–49.5%" set the top place
// against a range beat.mjs computed over one row too many; the core swapped the 45.3 alone for the nearest drawn 53.1 and
// offered "75.8% vs 53.1%–49.5%" — a range printed upside down, its low end above its high end.
const SHARES = [
  ["American Samoa", 75.8], ["Tonga", 70.5], ["Nauru", 69.9], ["Kiribati", 53.1], ["Palau", 52], ["Samoa", 50.7], ["Niue", 49.5],
].map(([name, value]) => ({ name: name as string, value: value as number }));
const NAMES = SHARES.map((r) => r.name);
const noted = (note: string) =>
  validateGestures({
    gestures: [{ do: "highlight", mark: NAMES[0] }, { do: "compare", marks: [NAMES[0], ...NAMES.slice(3)], note }, { do: "pull-back", mark: NAMES[0] }],
    rows: SHARES,
    family: "length",
    format: "web",
    claim: { takeaway: "In 2024 American Samoa had the highest share of obese adults." },
    repair: true,
  }).gestures[1].note;
// The same places as tonnes landed, the range on a highlight of the four rows it covers.
const TONNES = SHARES.map((r) => ({ name: r.name, value: r.value * 10 }));
const lit = (note: string) =>
  validateGestures({
    gestures: [{ do: "highlight", mark: NAMES[0] }, { do: "highlight", marks: NAMES.slice(3), note }, { do: "compare", marks: NAMES.slice(0, 2) }],
    rows: TONNES,
    family: "length",
    format: "web",
    // The takeaway names the four rows the highlight lights: before 2026-11-29 "American Samoa" alone also named "Samoa",
    // and that false match was all that let this highlight serve the takeaway.
    claim: { takeaway: "In 2024 American Samoa landed the most fish, far above Kiribati, Palau, Samoa and Niue." },
    repair: true,
  }).gestures[1].note;

describe("a wrong end of a range in a compare's note", () => {
  it("should be the one figure of the one row a compare of shares keeps, once cut to a pair", () => {
    expect(noted("75.8% vs 45.3%–49.5%")).toBe("75.8% vs 53.1% (Kiribati)");
  });

  it("should be fixed by rewriting the whole range from the rows it covers, low end first", () => {
    expect(lit("Next four: 453–495")).toBe("Next four: 495–531");
  });

  it("should keep a range that is already right", () => {
    expect(lit("Next four: 495–531")).toBe("Next four: 495–531");
  });
});
