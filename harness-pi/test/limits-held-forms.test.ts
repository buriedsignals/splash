import { describe, expect, it } from "bun:test";
import { heldForms } from "../craft/_shared/guards.mjs";

// sealed2-wp-rwanda-top seeded (Qwen3.5-9B on Osaurus, 2026-11-26): the static ladder spent the journalist's limits
// before a single row, printing "Share of women in parliament, per cent." over nine bars.
const NAMED = "Lower or single chamber only. Rwanda reserves 24 of its 80 seats for women.";

describe("the limits forms a static plate may print", () => {
  it("should keep only the forms that hold the journalist's words", () => {
    expect(heldForms([`${NAMED} Rwanda's share is 63.8%.`, "Share of women in parliament, per cent."], NAMED)).toEqual([`${NAMED} Rwanda's share is 63.8%.`]);
  });

  it("should keep every form when the journalist named no limits", () => {
    expect(heldForms(["A.", "B."], undefined)).toEqual(["A.", "B."]);
  });

  it("should keep every form when none holds the journalist's words", () => {
    expect(heldForms(["A.", "B."], NAMED)).toEqual(["A.", "B."]);
  });
});
