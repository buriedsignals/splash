// beat.mjs for the worked example proof/static-bullet-low-carbon-share, as a PAIRED gesture video — "Pologne : +17,3
// points de bas-carbone depuis 2015, et toujours la seule des six sous la moitié". Three gestures, in story order:
// reveal, subject, conclusion. Every number is COMPUTED from data.json.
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
const [ENTITY, YEAR] = [col("Entity"), col("Year")];
// The source columns by type, not by position: a text column after them (Entity_fr) would make every share NaN.
const SOURCES = table.columns.filter((c) => c.type === "number" && c.name !== "Year").map((c) => c.name);
const LOW_CARBON = ["Other renewables", "Bioenergy", "Solar", "Wind", "Hydropower", "Nuclear"];
const shareFor = (entity, year) => {
  const row = table.rows.find((r) => r[ENTITY] === entity && readingOf(r[YEAR]) === year);
  if (!row) return null; // a missing year is a gap, drawn as n/a
  const total = SOURCES.reduce((s, c) => s + Number(row[col(c)]), 0);
  return (LOW_CARBON.reduce((s, c) => s + Number(row[col(c)]), 0) / total) * 100;
};
const FRENCH = { France: "France", Germany: "Allemagne", Norway: "Norvège", Poland: "Pologne", Sweden: "Suède", Switzerland: "Suisse" };
// One row per country: the comparative state (2015) then the measure (2024), sorted by the change.
const rows = [...new Set(table.rows.map((r) => r[ENTITY]))]
  .map((e) => ({ name: FRENCH[e] ?? e, values: [shareFor(e, 2015), shareFor(e, 2024)] }))
  .sort((a, b) => b.values[1] - b.values[0] - (a.values[1] - a.values[0]));
const moved = rows[0];
const one = (v) => v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default {
  eyebrow: "Énergie · Europe",
  series: ["2015", "2024"],
  rows,
  unit: "% de bas-carbone dans l’électricité",
  ceiling: 100,
  gestures: [
    { do: "reveal" },
    { do: "highlight", mark: "Pologne" },
    { do: "annotate", mark: "Pologne", note: `+${one(moved.values[1] - moved.values[0])} points depuis 2015` },
  ],
  title: "La Pologne a gagné 17,3 points de bas-carbone depuis 2015, et reste la seule des six sous la moitié",
  source: ["Source : Ember, Energy Institute – Statistical Review of World Energy (2025), via Our World in Data", "Ember, Energy Institute, via OWID"],
  check() {
    if (moved.name !== "Pologne") throw new Error(`the country that moved furthest is ${moved.name}, not Poland`);
    const under = rows.filter((r) => r.values[1] < 50);
    if (under.length !== 1 || under[0] !== moved) throw new Error("Poland is not the only one under half");
  },
};
