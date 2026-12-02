import { afterAll, describe, expect, it } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveDirectionFamilies } from "../../shared/design-base/resolve-families.mjs";
import { composeStoryDirection, writeStoryDirection } from "../src/direction-candidates.ts";

// sealed6-ca-electricity-mix (12B, 2026-12-02): DIRECTION.md set display in the newsroom's Source Serif 4, the
// shared reader brought the register back without familySource, and every render refused it as an unknown role.
const roots: string[] = [];
afterAll(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));
const TEXT = { display: "Coal fell", eyebrow: "Coal", body: "Coal fell", axis: "2025", annot: "Coal", value: "52.8" };

function storyWithHouseFaces() {
  const dir = mkdtempSync(join(tmpdir(), "run-direction-house-"));
  roots.push(dir);
  const faces = ["Source Serif 4", "Source Sans 3"];
  writeStoryDirection(
    dir,
    composeStoryDirection({ palette: { ground: "#FFFFFF", accent: "#0B7A75", origin: "newsroom" }, typefaces: faces, takeaway: "Coal fell" }),
    faces,
  );
  return dir;
}

// #shared resolves from the checkout's package.json, as at render time from the run root: the kit file is
// copied beside a beat, so the test copies it under the checkout too.
const REPO = join(import.meta.dirname, "..", "..");
const at = join(REPO, `.run-direction-house-${process.pid}`);
mkdirSync(at, { recursive: true });
roots.push(at);
copyFileSync(join(import.meta.dirname, "..", "craft", "_shared", "run-direction-house.mjs"), join(at, "run-direction-house.mjs"));
const { readRunDirection } = await import(join(at, "run-direction-house.mjs"));

describe("a run direction set in the newsroom's faces, read back by a kit", () => {
  it("should resolve its registers without refusing the house face as a role", () => {
    const run = readRunDirection(storyWithHouseFaces());
    expect(resolveDirectionFamilies(run, TEXT).registers.display.family).toBe("Source Serif 4");
  });
  it("should leave a ladder role to the ladder", () => {
    const run = readRunDirection(storyWithHouseFaces());
    const roles = Object.values(run.registers).filter((r: any) => ["serif", "sans", "geometric sans"].includes(r.family));
    expect(roles.every((r: any) => r.familySource === undefined)).toBe(true);
  });
});

describe("every kit that reads the run's direction", () => {
  it("should read it through the house-face reader, not the shared one", () => {
    const craft = join(import.meta.dirname, "..", "craft");
    const direct = [...new Bun.Glob("**/*.{mjs,tsx,ts,jsx}").scanSync(craft)]
      .filter((f) => !f.startsWith("gestures/research/") && f !== "_shared/run-direction-house.mjs")
      .filter((f) => readFileSync(join(craft, f), "utf8").includes("design-base/run-direction.mjs"));
    expect(direct).toEqual([]);
  });
});
