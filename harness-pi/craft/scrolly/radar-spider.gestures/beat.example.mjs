// beat.mjs for the worked example proof/static-radar-electricity-mix — "La France et l’Allemagne produisent presque
// autant d’électricité, avec des mix opposés" — written for the gesture kit: the staging is the `gestures` list. Each
// spoke is a share of the country's own production; every number is COMPUTED from data.json.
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
const YEAR = 2024;
// The spokes, in editorial order: renewables, nuclear, fossil, clockwise from twelve.
const SPOKES = [
  ["Wind", "Éolien"], ["Solar", "Solaire"], ["Hydropower", "Hydraulique"], ["Bioenergy", "Bioénergie"],
  ["Other renewables", "Autres renouv."], ["Nuclear", "Nucléaire"], ["Gas", "Gaz"], ["Coal", "Charbon"], ["Oil", "Pétrole"],
];
const ITEMS = [["France", "France"], ["Germany", "Allemagne"]];
const entities = ITEMS.map(([entity, name]) => {
  const row = table.rows.find((r) => r[col("Entity")] === entity && readingOf(r[col("Year")]) === YEAR);
  const values = SPOKES.map(([c]) => Number(row[col(c)]));
  const total = values.reduce((a, b) => a + b, 0);
  return { name, total, values: Object.fromEntries(SPOKES.map(([, label], i) => [label, (values[i] / total) * 100])) };
});
const [fr, de] = entities;
const one = (v) => v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace(/[  ]/g, " ");

export default {
  eyebrow: "Énergie · Europe",
  axes: SPOKES.map(([, label]) => label),
  entities,
  // The one radial scale: every spoke runs 0 to 80 %.
  ceiling: 80,
  // Each gesture carries its card: the sentence the reader reads while it plays, stating the figure its picture shows.
  gestures: [
    { do: "highlight", mark: "France", card: `La France tire ${one(fr.values["Nucléaire"])} % de son électricité du nucléaire.` },
    { do: "highlight", mark: "Allemagne", card: `L’Allemagne n’en a plus : ${one(de.values["Nucléaire"])} %. Son mix penche vers l’éolien, ${one(de.values["Éolien"])} %.` },
    { do: "compare", marks: ["Allemagne · Éolien", "France · Éolien"], note: `${one(de.values["Éolien"])} % contre ${one(fr.values["Éolien"])} %`, card: `L’éolien fait ${one(de.values["Éolien"])} % du mix allemand, contre ${one(fr.values["Éolien"])} % du mix français.` },
  ],
  format: (v) => `${Math.round(v)} %`,
  title: "La France et l’Allemagne produisent presque autant d’électricité, avec des mix opposés",
  limits: [
    `Part de chaque source dans la production électrique du pays, en ${YEAR}. France ${one(fr.total)} TWh, Allemagne ${one(de.total)} TWh.`,
    `Part de chaque source dans la production électrique du pays, en ${YEAR}.`,
  ],
  source: "Source : Ember, Energy Institute – Statistical Review of World Energy (2025), via Our World in Data",
  alt: `Radar à neuf rayons : la part de chaque source dans la production électrique de la France et de l’Allemagne en ${YEAR}. Le polygone français est étiré vers le nucléaire (${one(fr.values["Nucléaire"])} %), celui de l’Allemagne vers l’éolien (${one(de.values["Éolien"])} %).`,
  check() {
    if (!(Math.max(fr.total, de.total) / Math.min(fr.total, de.total) < 1.15)) throw new Error("France and Germany no longer generate nearly the same total");
    if (!(fr.values["Nucléaire"] > 50 && de.values["Nucléaire"] < 1)) throw new Error("the two mixes are no longer opposite on nuclear");
  },
};
