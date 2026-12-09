// sealed6-ca-interprovincial-flow (gemma-4-12b, 2026-12-06): the video flow kit held a fixed Europe window, Europe's
// sea probes and alpha-3 codes, so flows between Canada's provinces had no map at all. The window now follows the
// origin and its largest hosts, places come from places.mjs (subdivisions included), and a window outside Europe adds
// a grid of sea probes. A European story keeps the worked example's window, seats and probes.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CRAFT = join(import.meta.dir, "..", "craft");
const dir = join(
  homedir(),
  ".splash-harness",
  "bench",
  "root",
  "stories",
  `zz-flow-video-places-${process.pid}`,
  "beats",
  "1",
);
mkdirSync(dir, { recursive: true });
afterAll(() => rmSync(join(dir, "..", ".."), { recursive: true, force: true }));
const KIT = join(CRAFT, "video", "flow-map-route-and-origin-destination");
for (const f of readdirSync(KIT))
  cpSync(join(KIT, f), join(dir, f), { recursive: true });
for (const f of readdirSync(join(CRAFT, "_shared")))
  cpSync(join(CRAFT, "_shared", f), join(dir, f), { recursive: true });
const { readingOf, subjectOf } = await import(join(dir, "subject.mjs"));
const { mapSeatsOf, seatsOf, WINDOW } = await import(join(dir, "map-plan.mjs"));

const flows = (pairs: [string, number][]) =>
  pairs.map(([iso, value]) => ({ iso, name: iso, value }));
const subjectFor = (origin: string, pairs: [string, number][]) =>
  subjectOf(readingOf({ origin, flows: flows(pairs) }, dir), {});

describe("the video flow map over any places", () => {
  const canada = subjectFor("CA-ON", [
    ["CA-AB", 24159],
    ["CA-BC", 19049],
    ["CA-QC", 9000],
    ["CA-NS", 4000],
  ]);

  it("should seat every Canadian province a flow names", () => {
    const seats = seatsOf(canada.geo, canada.window);
    expect(
      ["CA-ON", "CA-AB", "CA-BC", "CA-QC", "CA-NS"].filter((c) => !seats[c]),
    ).toEqual([]);
  });

  it("should frame the provinces on Canada", () => {
    const [west, , east] = canada.window;
    expect(west < -110 && east > -70 && east < -40).toBe(true);
  });

  it("should give a window outside Europe sea probes of its own", () => {
    const probes = Object.keys(
      mapSeatsOf(seatsOf(canada.geo, canada.window), canada),
    ).filter((k) => k.startsWith("sea-grid-"));
    expect(probes.length).toBe(25);
  });

  it("should keep the worked example's window and probes for a European story", () => {
    const europe = subjectFor("UKR", [
      ["DEU", 1250000],
      ["POL", 980000],
      ["CZE", 380000],
      ["ESP", 200000],
    ]);
    expect(europe.window).toBe(WINDOW);
    expect(
      Object.keys(mapSeatsOf(seatsOf(europe.geo, europe.window), europe)).some(
        (k) => k.startsWith("sea-grid-"),
      ),
    ).toBe(false);
  });

  it("should name the codes a map takes when a code is unknown", () => {
    expect(() =>
      subjectFor("CA-ON", [
        ["CA-XX", 1],
        ["CA-BC", 2],
        ["CA-QC", 3],
      ]),
    ).toThrow(/ISO 3166-2/);
  });
});
