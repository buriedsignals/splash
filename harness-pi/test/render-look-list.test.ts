import { describe, expect, it } from "bun:test";
import { lookList } from "../src/tools/run.ts";

// sealed2-fr-france-italie seeded run 2 (Qwen3.5-9B on Osaurus, 2026-11-26): the scrolly runner named card 1 to look at,
// then render_beat appended every card's PNG; Qwen looked at all seven, a minute each, and the craft ran past its cap.
describe("render_beat's look list", () => {
  const pngs = ["/r/card-1.png", "/r/card-2.png", "/r/card-3.png"];

  it("should add nothing when the runner already named what to look at", () => {
    expect(lookList("rendered\nlook at: /r/card-1.png\n", pngs)).toBe("");
  });

  it("should name every PNG when the runner named none", () => {
    expect(lookList("rendered\n", pngs)).toBe("\nlook at: /r/card-1.png, /r/card-2.png, /r/card-3.png");
  });
});
