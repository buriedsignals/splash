import { describe, expect, it } from "bun:test";
import { scrollyReport } from "../craft/_shared/scrolly-report.mjs";

// sealed2-fr-france-italie seeded run 3 (Qwen3.5-9B on Osaurus, 2026-11-26): the runner named card 1 to look at — a
// trace of France alone. Qwen read the missing Italy as a broken beat, rewrote a passing render and ran past the cap.
describe("scrolly render report", () => {
  const cards = ["/r/card-1.png", "/r/card-2.png", "/r/card-3.png"];

  it("should name the last card, the one that carries the whole picture", () => {
    expect(scrollyReport("/r/shots", cards)).toContain("look at: /r/card-3.png");
  });

  it("should not list the other cards for the model to open", () => {
    expect(scrollyReport("/r/shots", cards)).not.toContain("/r/card-2.png");
  });
});
