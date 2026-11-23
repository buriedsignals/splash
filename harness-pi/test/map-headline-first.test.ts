import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { headlineLast } from "../craft/_shared/headline-last.mjs";

// Rémy, 2026-11-23: a map prints the journalist's whole takeaway before any shorter form. The point-map kits walked
// their column shares outside the title forms, so a narrow column took title[1] before a wider one was tried with
// title[0] (gx-proportional-symbol static, 26B, 2026-11-20: scored headline=false).
describe("headlineLast", () => {
  it("should try every share with the whole title before any shorter form", () => {
    const rungs = [0.3, 0.42].flatMap((share) => [0, 1].map((title) => ({ share, title })));
    expect(headlineLast(rungs).map((r: any) => `${r.title}@${r.share}`)).toEqual(["0@0.3", "0@0.42", "1@0.3", "1@0.42"]);
  });

  for (const kit of ["GestureGeoPointStaticSymbol.tsx", "GestureGeoPointStaticContour.tsx", "GestureGeoPointStaticLocator.tsx"])
    it(`should order ${kit}'s ladder with the whole title first`, () => {
      const src = readFileSync(join(import.meta.dirname, "..", "craft", "_shared", kit), "utf8");
      expect(src).toMatch(/for \(const rung of headlineLast\(rungs\)\)/);
    });
});
