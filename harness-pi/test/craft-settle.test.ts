import { describe, expect, it } from "bun:test";
import { craftSettle } from "../src/craft-settle.ts";

// sealed2-fr-france-italie seeded run 4 (Qwen3.5-9B on Osaurus, 2026-11-26): the render passed every check at 5.5 min,
// Qwen looked at the card it was told to, said "the render looks good", then opened every other card and re-edited a
// passing beat until the 15-minute cap.
describe("craft settle — a passing render, looked at, ends the craft", () => {
  it("should end the craft at the first idle call after a passing render and its look", () => {
    const settle = craftSettle();
    settle("render_beat", false);
    settle("look", false);
    expect(settle("look", false)).toMatch(/rendered, looked at/);
  });

  it("should leave the model its edit right after the look", () => {
    const settle = craftSettle();
    settle("render_beat", false);
    settle("look", false);
    expect(settle("edit_file", false)).toBeUndefined();
  });

  it("should not end the craft once an edit followed the look, until the next render is looked at", () => {
    const settle = craftSettle();
    settle("render_beat", false);
    settle("look", false);
    settle("edit_file", false);
    expect(settle("look", false)).toBeUndefined();
  });

  it("should not end the craft after a refused render", () => {
    const settle = craftSettle();
    settle("render_beat", true);
    settle("look", false);
    expect(settle("read_file", false)).toBeUndefined();
  });
});
