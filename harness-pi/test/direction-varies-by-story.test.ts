import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  composeStoryDirection,
  writeStoryDirection,
} from "../src/direction-candidates.ts";

// U23 (R17): two stories under one newsroom get different directions; the ground and the faces stay
// the newsroom's, and the accent follows the palette skill's order (subject convention, then house).
const GROUND = "#F5F1E8";
const FACES = ["Source Serif 4", "Inter"];
const energy = () =>
  composeStoryDirection({
    palette: { ground: GROUND, accent: "#3A3A3A", origin: "subject" },
    typefaces: FACES,
    subject: "coal power",
    takeaway: "Coal fell by half in a decade",
  });
const election = () =>
  composeStoryDirection({
    palette: { ground: GROUND, accent: "#0B7A75", origin: "newsroom" },
    typefaces: FACES,
    subject: "parliament elections",
    takeaway: "The ruling party lost its majority",
  });

const roots: string[] = [];
function written(result: ReturnType<typeof energy>) {
  const dir = mkdtempSync(join(tmpdir(), "story-direction-"));
  roots.push(dir);
  writeStoryDirection(dir, result, FACES);
  return readFileSync(join(dir, "DIRECTION.md"), "utf8");
}
afterAll(() =>
  roots.forEach((r) => rmSync(r, { recursive: true, force: true })),
);

describe("a direction composed for one story", () => {
  it("should differ between an energy story and an election story", () => {
    expect(energy().chosen.accent).not.toBe(election().chosen.accent);
  });
  it("should keep the coal convention's own colour, not re-set it in a filed value", () => {
    expect(energy().chosen.accent).toBe("#3A3A3A");
  });
  it("should keep the newsroom's ground on a convention story", () => {
    expect(energy().chosen.ground).toBe(GROUND);
  });
  it("should keep the newsroom's faces on a convention story", () => {
    expect(energy().chosen.registers.display.family).toBe("Source Serif 4");
  });
  it("should say in DIRECTION.md that the subject's convention won", () => {
    expect(written(energy())).toMatch(
      /## Colour[\s\S]*coal and fossil fuel convention/,
    );
  });
  it("should say in DIRECTION.md that a story with no convention keeps the house accent", () => {
    expect(written(election())).toMatch(
      /## Colour[\s\S]*carries no convention/,
    );
  });
  it("should record a PALETTE.md ground as chosen, not measured", () => {
    expect(written(energy())).toContain("- groundSource: chosen");
  });
});
