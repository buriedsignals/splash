import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { cameraIn } from "../craft/_shared/geo-camera.mjs";

// gx-proportional-symbol static (2026-11-24): with the whole title first, the copy column took 42 % and the map box
// fell to 472x436 against a 1000x760 plate. The plate was stretched into the box while the circles were laid on the
// camera (573px wide): Zaporizhzhia's circle landed 73px east of Zaporizhzhia, and its label, placed on the true
// spot, read as stranded over Romania.
describe("the plate and the marks share one camera", () => {
  const box = { x: 436, y: 52, width: 472, height: 436 };
  const aspect = 1000 / 760;

  it("should fill a beside box by width or height, whichever covers it", () => {
    expect(cameraIn(box, aspect, false).width).toBeCloseTo(436 * aspect, 6);
  });

  it("should keep the plate's own aspect", () => {
    const c = cameraIn(box, aspect, false);
    expect(c.width / c.height).toBeCloseTo(aspect, 9);
  });

  it("should fit and centre a stacked camera inside its band", () => {
    expect(cameraIn({ x: 0, y: 0, width: 400, height: 100 }, 2, true)).toEqual({
      x: 100,
      y: 0,
      width: 200,
      height: 100,
    });
  });

  for (const kit of [
    "GestureGeoPointStaticSymbol.tsx",
    "GestureGeoPointStaticLocator.tsx",
    "GestureGeoPointStaticContour.tsx",
  ])
    it(`should lay ${kit}'s plate on the camera, never on the box`, () => {
      const src = readFileSync(
        join(import.meta.dirname, "..", "craft", "_shared", kit),
        "utf8",
      );
      const image = src.slice(
        src.indexOf("<image"),
        src.indexOf("/>", src.indexOf("<image")),
      );
      expect(image.replace(/\s+/g, " ")).toMatch(
        /x=\{mapX\} y=\{mapY\} width=\{mapW\} height=\{mapH\}/,
      );
    });
});
