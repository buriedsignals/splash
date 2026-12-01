// Plan U8 (sealed5 br-states-map, scrolly, 2026-11-29): Piauí's and Alagoas's names were printed on each other —
// the scrolly map seated every name below its ring, whatever sat there. The driver now seats, nudges or hides.
import { describe, expect, it } from "bun:test";
import { applyGeoAreaState } from "../craft/_shared/gesture-geo-area-scrolly.mjs";

type Attrs = Record<string, string>;
// A text element as the driver sees it: attributes, and a box from its font size, anchor and words.
const textEl = (attrs: Attrs, words: string) => {
  const a: Attrs = { ...attrs };
  return {
    getAttribute: (k: string) => (k in a ? a[k] : null),
    setAttribute: (k: string, v: string) => void (a[k] = String(v)),
    removeAttribute: (k: string) => void delete a[k],
    hasAttribute: (k: string) => k in a,
    getBBox() {
      const fs = Number(a["font-size"] ?? a["data-fs"]);
      const width = words.length * fs * 0.55;
      const x = Number(a.x);
      const x0 =
        a["text-anchor"] === "middle"
          ? x - width / 2
          : a["text-anchor"] === "end"
            ? x - width
            : x;
      return { x: x0, y: Number(a.y) - fs * 0.6, width, height: fs * 1.2 };
    },
    attrs: a,
  };
};
const svgWith = (names: ReturnType<typeof textEl>[]) => {
  const svg = {
    getAttribute: (k: string) => (k === "data-frame-w" ? "800" : null),
    setAttribute: () => {},
    querySelectorAll: (sel: string) => (sel === "[data-geo-name]" ? names : []),
  };
  return { querySelector: () => svg } as unknown as Element;
};
const box = (el: ReturnType<typeof textEl>) => {
  const b = el.getBBox();
  return { x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height };
};
const apart = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
  a.x1 <= b.x0 || a.x0 >= b.x1 || a.y1 <= b.y0 || a.y0 >= b.y1;
// Two neighbours whose rings sit 30px apart on the same row, as Piauí and Alagoas did once the camera closed in.
const pair = () => [
  textEl(
    {
      "data-geo-name": "PI",
      "data-sx": "400",
      "data-sy": "300",
      "data-dy": "20",
      "data-fs": "15",
      x: "400",
      y: "320",
    },
    "Piauí 7.1",
  ),
  textEl(
    {
      "data-geo-name": "AL",
      "data-sx": "430",
      "data-sy": "300",
      "data-dy": "20",
      "data-fs": "15",
      x: "430",
      y: "320",
    },
    "Alagoas 7.0",
  ),
];
const state = { "n:PI": 1, "n:AL": 1, vx: 0, vy: 0, vw: 800, vh: 600 };

describe("the scrolly choropleth's names", () => {
  it("should not print two neighbours' names on each other", () => {
    const names = pair();
    applyGeoAreaState(svgWith(names), state, { resized: true });
    const shown = names.filter((n) => Number(n.attrs.opacity) > 0);
    expect(
      shown.length === 2 ? apart(box(shown[0]), box(shown[1])) : true,
    ).toBe(true);
  });

  it("should still show both when there is room around them", () => {
    const names = pair();
    applyGeoAreaState(svgWith(names), state, { resized: true });
    expect(names.map((n) => n.attrs.opacity)).toEqual(["1", "1"]);
  });

  it("should hide a name with no clear seat rather than print it on another", () => {
    // Thirty places on one point: no seat or nudge around it can hold all thirty names.
    const crowd = Array.from({ length: 30 }, (_, i) =>
      textEl(
        {
          "data-geo-name": `P${i}`,
          "data-sx": "400",
          "data-sy": "300",
          "data-dy": "20",
          "data-fs": "15",
          x: "400",
          y: "320",
        },
        `Place ${i} 7.0`,
      ),
    );
    const lit = Object.fromEntries(crowd.map((_, i) => [`n:P${i}`, 1]));
    applyGeoAreaState(svgWith(crowd), { ...state, ...lit }, { resized: true });
    const shown = crowd.filter((n) => Number(n.attrs.opacity) > 0).map(box);
    const overlapping = shown.some((a, i) =>
      shown.some((b, j) => i < j && !apart(a, b)),
    );
    expect([
      overlapping,
      crowd.some((n) => n.attrs["data-dropped"] === "1"),
    ]).toEqual([false, true]);
  });
});
