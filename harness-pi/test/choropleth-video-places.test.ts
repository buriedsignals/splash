// Rémy, 2026-12-09: every map kit takes the world. The video choropleth's camera held Europe whatever the study, and
// its sea was read off two North Atlantic probes: a study of Africa was drawn off the frame.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const dir = join(homedir(), ".splash-harness", "bench", "root", "stories", `zz-choropleth-video-places-${process.pid}`, "beat");
mkdirSync(dir, { recursive: true });
cpSync(join(CRAFT, "video", "choropleth"), dir, { recursive: true });
cpSync(join(CRAFT, "_shared"), dir, { recursive: true });
afterAll(() => rmSync(join(dir, ".."), { recursive: true, force: true }));

const africa = ["NGA", "GHA", "CIV", "SEN", "MLI", "NER", "TCD", "CMR", "KEN", "ETH", "ZAF", "AGO"];
const beatOf = (codes: string[]) => ({ rows: codes.map((iso, i) => ({ iso, name: iso, value: 10 + i * 7 })), breaks: [30, 60], subject: codes[codes.length - 1] });

describe("the video choropleth outside Europe", () => {
  it("should frame the study's own window", async () => {
    const { readingOf } = await import(join(dir, "subject.mjs"));
    expect(readingOf(beatOf(africa), dir).reading.window.south).toBeLessThan(-20);
  });
  it("should centre the whole-map camera on the study", async () => {
    const { readingOf } = await import(join(dir, "subject.mjs"));
    const { camerasOf } = await import(join(dir, "map-plan.mjs"));
    const { reading } = readingOf(beatOf(africa), dir);
    const subject = { ...reading, seats: reading.seats, ODD_ONE: reading.ODD_ONE, closeUpSeats: [reading.seats.ETH] };
    expect(camerasOf(subject, "landscape").whole.camY).toBeGreaterThan(0.45); // Mercator 0.5 is the equator; Europe opens near 0.32
  });
  it("should probe the sea inside the study's window", async () => {
    const { readingOf } = await import(join(dir, "subject.mjs"));
    const { seaGridOf } = await import(join(dir, "build.mjs"));
    const { window } = readingOf(beatOf(africa), dir).reading;
    expect(seaGridOf(window).every(({ seat: [x, y] }: { seat: number[] }) => x > window.west && x < window.east && y > window.south && y < window.north)).toBe(true);
  });
  it("should keep a European study on the worked example's camera", async () => {
    const { readingOf } = await import(join(dir, "subject.mjs"));
    expect(readingOf(beatOf(["FRA", "DEU", "POL", "ESP", "ITA", "PRT"]), dir).reading.window).toBeNull();
  });
});
