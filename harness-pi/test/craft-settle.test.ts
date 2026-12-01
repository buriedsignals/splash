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

// p1-repro-vietnam-clean-cooking (12B, 2026-12-01): the video rendered and passed at 6.9 min; the 12B looked, sent an
// edit the beat already held ("nothing changed"), rendered the same beat again and ran into the 15-minute cap.
describe("craft settle — an edit that changes nothing is idle", () => {
  it("should end the craft on an edit that changed nothing after a passing render and its look", () => {
    const settle = craftSettle();
    settle("render_beat", false);
    settle("look", false);
    expect(
      settle("edit_file", false, "beats/1/beat.mjs already holds this edit's new_text: an earlier edit applied it, and nothing changed."),
    ).toMatch(/rendered, looked at/);
  });

  it("should leave an edit that changed nothing before the look", () => {
    const settle = craftSettle();
    settle("render_beat", false);
    expect(settle("edit_file", false, "an earlier edit applied it, and nothing changed.")).toBeUndefined();
  });
});
