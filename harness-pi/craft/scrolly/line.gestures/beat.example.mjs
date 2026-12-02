// beat.mjs (scrolly) for the worked example proof/co2-suisse — "En 2024, la Suisse a émis moins de CO₂ sur son territoire
// qu'en 1967." Every number on the plate is COMPUTED from data.json; the staging is the gestures below.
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
const [ENTITY, YEAR, VALUE] = [col("Entity"), col("Year"), col("Annual CO₂ emissions")];

// One reading per year, in millions of tonnes, from 1950.
const points = table.rows
  .filter((r) => r[ENTITY] === "Switzerland" && readingOf(r[YEAR]) >= 1950)
  .map((r) => ({ series: "Suisse", t: readingOf(r[YEAR]), value: readingOf(r[VALUE]) / 1e6 }));
const at = (year) => points.find((p) => p.t === year).value;
const last = points.at(-1);
const peak = points.reduce((a, b) => (b.value > a.value ? b : a));
const fr = (v, d = 1) => v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/[  ]/g, " ");

export default {
  eyebrow: "Climat · Suisse",
  points,
  unit: "Mt de CO₂ par an",
  format: (v) => fr(v),
  title: "En 2024, la Suisse a émis moins de CO₂ sur son territoire qu'en 1967.",
  limits: "Émissions territoriales seulement, hors biens importés et aviation internationale.",
  source: "Source : Global Carbon Budget 2025, via Our World in Data",
  alt: `Courbe des émissions territoriales suisses de CO₂ de 1950 à ${last.t} : un pic en ${peak.t}, puis une baisse jusqu'à ${fr(last.value)} Mt, sous les ${fr(at(1967))} Mt de 1967.`,
  gestures: [
    // The line draws itself to its peak, linear in time; each card's words state the figure its picture shows.
    { do: "trace", mark: String(peak.t), card: `De 1950 à ${peak.t}, les émissions suisses montent jusqu'à ${fr(peak.value)} Mt par an.` },
    { do: "name", mark: String(peak.t), note: `pic de ${peak.t} : ${fr(peak.value)} Mt`, card: `Le pic de ${peak.t} : ${fr(peak.value)} Mt.` },
    {
      do: "compare",
      marks: [String(last.t), "1967"],
      note: `${last.t} : ${fr(last.value)} Mt, sous les ${fr(at(1967))} Mt de 1967`,
      card: `En ${last.t}, ${fr(last.value)} Mt : la courbe repasse sous les ${fr(at(1967))} Mt de 1967.`,
    },
  ],
  check() {
    if (!(last.value < at(1967))) throw new Error(`${last.t} (${last.value}) is not below the 1967 level (${at(1967)})`);
  },
};
