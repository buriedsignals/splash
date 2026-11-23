import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { creditDataInEveryForm, refuseBasemapOnlyCredit } from "../craft/_shared/source-forms.mjs";

// gx-proportional-symbol video (Qwen3.5-9B, mvq70): the last form was « © MapTiler © OpenStreetMap » alone; the
// longer forms found no corner of open sea, so the video credited the basemap and never the data.
const FORMS = [
  "Source : WRI Global Power Plant Database v1.3.0 · fond de carte MapTiler (dataviz) · © MapTiler © OpenStreetMap",
  "WRI · fond de carte MapTiler (dataviz) · © MapTiler © OpenStreetMap",
  "© MapTiler © OpenStreetMap",
];

describe("a credit form that names only the basemap", () => {
  it("should refuse it, giving a form that keeps the data's source", () => {
    expect(() => refuseBasemapOnlyCredit(FORMS)).toThrow(/source\[2\].*names only the basemap.*"WRI · © MapTiler © OpenStreetMap"/);
  });

  it("should pass forms that all name the data", () => {
    expect(() => refuseBasemapOnlyCredit(FORMS.slice(0, 2))).not.toThrow();
  });

  it("should take the data's name from the shortest form before it", () => {
    expect(() =>
      refuseBasemapOnlyCredit(["Source : Ember, via OWID · © MapTiler © OpenStreetMap", "© MapTiler © OpenStreetMap"]),
    ).toThrow(/"Ember, via OWID · © MapTiler © OpenStreetMap"/);
  });

  it("should write the data's name into a basemap-only form when a longer form names it", () => {
    expect(creditDataInEveryForm(FORMS)[2]).toBe("WRI · © MapTiler © OpenStreetMap");
  });

  it("should not take a date stamp for the data's name (contour-isoline replay)", () => {
    expect(creditDataInEveryForm(["Données au 27/10/2026 · © MapTiler © OpenStreetMap", "© MapTiler © OpenStreetMap"])[1]).toBe("© MapTiler © OpenStreetMap");
  });

  it("should leave a form no earlier one names the data for", () => {
    expect(creditDataInEveryForm(["© MapTiler © OpenStreetMap"])).toEqual(["© MapTiler © OpenStreetMap"]);
  });
});

// gx-contour-isoline video (26B replay, 2026-11-22): the data is measured from the map, so its only name is the method
// phrase; the basemap-only form took that whole phrase, no form fitted a row of sea, and the student invented "WRI".
describe("a basemap-only form whose data is named by a long method phrase", () => {
  const forms = [
    "Fond de carte MapTiler · champ mesuré sur une grille de 6 km en projection équivalente (LAEA) · © MapTiler © OpenStreetMap",
    "Fond de carte MapTiler · © MapTiler © OpenStreetMap",
  ];
  it("should end on a form that names the phrase's head only", () => {
    expect(creditDataInEveryForm(forms).at(-1)).toBe("champ mesuré · © MapTiler © OpenStreetMap");
  });
  it("should keep the full phrase in a longer form", () => {
    expect(creditDataInEveryForm(forms)).toContain("champ mesuré sur une grille de 6 km en projection équivalente (LAEA) · © MapTiler © OpenStreetMap");
  });
  it("should add nothing when the name is already short", () => {
    expect(creditDataInEveryForm(FORMS)).toHaveLength(3);
  });
});
