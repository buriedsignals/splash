// sealed6-ca-interprovincial-flow (gemma-4-12b, 2026-12-09) read the destination code column as the name: the video
// flow map labelled every province "CA-BC 22 k". A map kit names a place its row names only by its code.
import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SHARED = join(import.meta.dir, "..", "craft", "_shared");
const here = mkdtempSync(join(tmpdir(), "place-names-"));
cpSync(SHARED, here, { recursive: true });
afterAll(() => rmSync(here, { recursive: true, force: true }));
const { namePlacesFromCodes } = await import(join(SHARED, "place-names.mjs"));
const { applyStoryboard } = await import(join(SHARED, "guards.mjs"));

describe("a map row named by its code", () => {
  it("should take its province's name", () => {
    const beat = { lang: "en", flows: [{ iso: "CA-BC", name: "CA-BC", value: 1 }] };
    namePlacesFromCodes(beat, here);
    expect(beat.flows[0].name).toBe("British Columbia");
  });
  it("should take its country's name in the story's language", () => {
    const beat = { lang: "fr", rows: [{ iso: "DEU", name: "DEU", value: 1 }] };
    namePlacesFromCodes(beat, here);
    expect(beat.rows[0].name).toBe("Allemagne");
  });
  it("should name a row that carries no name", () => {
    const beat = { lang: "en", rows: [{ key: "CA-ON", value: 1 }] };
    namePlacesFromCodes(beat, here);
    expect(beat.rows[0].name).toBe("Ontario");
  });
  it("should keep a name the row gives", () => {
    const beat = { lang: "en", rows: [{ iso: "GBR", name: "UK", value: 1 }] };
    namePlacesFromCodes(beat, here);
    expect(beat.rows[0].name).toBe("UK");
  });
  it("should be named on every map kit's way in (applyStoryboard)", () => {
    const beat = { lang: "en", title: "T", limits: "", source: "S", flows: [{ iso: "CA-QC", name: "CA-QC", value: 1 }], check() {} };
    applyStoryboard(beat, here);
    expect(beat.flows[0].name).toBe("Québec");
  });
});
