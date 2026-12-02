// beat.mjs for the worked example proof/static-dot-density-europe-stations, as a scrolly GESTURE beat — "72 sites nucléaires sur
// 8 900 centrales bas-carbone — et un tiers de la puissance". One dot per station at its own coordinates; the marks
// a gesture names are the GROUPS (a fuel), each worth its count of dots. Every number is COMPUTED from data.json.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localeOf } from "./locale.mjs";

// The story's language (STORYBOARD.md); "fr" only for this example read in place.
const LOCALE = localeOf(import.meta.dirname, "fr");
// A cell with no reading (null, empty, "-") is a gap, NaN, never a 0: Number(null) and Number("") are 0.
const readingOf = (v) => (v === null || v === undefined || v === "" || v === "-" ? NaN : Number(v));

const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
// A column by its name; an index already looked up passes through ([col("a"), col("b")].map(col) is harmless).
const col = (name) => {
  if (Number.isInteger(name)) return name;
  const i = table.columns.findIndex((c) => c.name === name);
  if (i < 0) throw new Error(`data.json has no column ${JSON.stringify(name)}; its columns are ${table.columns.map((c) => c.name).join(", ")}`);
  return i;
};
const [LON, LAT, FUEL, MW] = [col("lon"), col("lat"), col("fuel"), col("capacity_mw")];

// THE JOIN of a dot map is its coordinates: one { lon, lat, group } per row.
const points = table.rows.map((r) => ({ lon: readingOf(r[LON]), lat: readingOf(r[LAT]), group: r[FUEL] }));
const groupNames = { Nuclear: "nucléaire", Hydro: "hydraulique", Wind: "éolien", Solar: "solaire", Biomass: "biomasse", Geothermal: "géothermie" };
const nuclear = table.rows.filter((r) => r[FUEL] === "Nuclear");
const mw = (rs) => rs.reduce((s, r) => s + readingOf(r[MW]), 0);
const shareCapacity = (mw(nuclear) / mw(table.rows)) * 100;
const plain = (s) => s.replace(/[  ]/g, " ");
const n0 = (v) => plain(Math.round(v).toLocaleString(LOCALE));
const one = (v) => plain(v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

export default {
  eyebrow: "Énergie · Europe",
  points,
  groupNames,
  gestures: [
    { do: "name", mark: "Nuclear", card: [`Chaque point est une centrale bas-carbone : ${n0(points.length)} en Europe. Les sites nucléaires sont cerclés.`] },
    { do: "filter", marks: ["Nuclear"], note: `${nuclear.length} sites nucléaires`, card: [`Ils ne sont que ${nuclear.length}.`] },
  ],
  unit: "un point = une centrale bas-carbone",
  missingLabel: "",
  format: (v) => n0(v),
  title: [
    "72 sites nucléaires sur 8 900 centrales bas-carbone — et un tiers de la puissance",
    `${nuclear.length} sites nucléaires, un tiers de la puissance`,
  ],
  limits: [
    `Une centrale bas-carbone, un point, à ses propres coordonnées : les ${n0(points.length)} sites que la base recense en Europe.`,
    `Une centrale, un point.`,
  ],
  reading: ["Lecture : chaque point est une centrale, là où la base la situe ; les sites nucléaires sont cerclés, pas recolorés.", "Lecture : un point, une centrale."],
  source: "Source : WRI Global Power Plant Database v1.3.0",
  alt: `Carte de points de l’Europe : ${n0(points.length)} centrales bas-carbone, une par point. Les ${nuclear.length} sites nucléaires, cerclés, font ${one(shareCapacity)} % de la puissance installée.`,
  check() {
    if (nuclear.length !== 72) throw new Error(`the takeaway says 72 reactors; the data holds ${nuclear.length}`);
    if (Math.round(points.length / 100) * 100 !== 8900) throw new Error(`the takeaway says 8 900 stations; the data holds ${points.length}`);
    if (!(shareCapacity > 30 && shareCapacity < 37)) throw new Error(`the takeaway says a third of the capacity; nuclear holds ${one(shareCapacity)} %`);
  },
};
