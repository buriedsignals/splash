// beat.mjs for the worked example proof/static-hex-grid-europe-protection, as a scrolly GESTURE beat — "Par habitant, ce n’est
// pas l’Allemagne : la Tchéquie accueille 36,1 Ukrainiens pour 1 000 habitants". One hexagon per country on the kit's
// designed grid; the staging is the `gestures` list. Every number is COMPUTED from data.json.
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
const [CODE, PEOPLE, POP, MONTH] = [col("code"), col("people"), col("population"), col("month")];
const FRENCH = { CZE: "Tchéquie", DEU: "Allemagne", POL: "Pologne", UKR: "Ukraine" };

// THE JOIN: `key` is the code the grid places; the value is a rate per 1,000 inhabitants, computed.
const rows = table.rows.map((r) => ({ key: r[CODE], name: FRENCH[r[CODE]] ?? r[CODE], value: (readingOf(r[PEOPLE]) / readingOf(r[POP])) * 1000 }));
// Ukraine has a cell on the grid and no reading: it is where the people counted come from. Drawn as no data.
rows.push({ key: "UKR", name: "Ukraine", value: null });

const measured = rows.filter((r) => r.value !== null);
const byRate = [...measured].sort((a, b) => b.value - a.value);
const top = byRate[0];
const germany = rows.find((r) => r.key === "DEU");
const month = table.rows[0][MONTH];
const one = (v) => v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace(/[  ]/g, " ");

export default {
  eyebrow: "Migrations · Europe",
  rows,
  breaks: [5, 12, 18, 25],
  gestures: [
    { do: "name", mark: "CZE", note: `Tchéquie : ${one(top.value)} pour 1 000 habitants`, card: [`La Tchéquie accueille ${one(top.value)} Ukrainiens pour 1 000 habitants : le taux le plus élevé d’Europe.`] },
    { do: "compare", marks: ["CZE", "DEU"], note: `L’Allemagne : ${one(germany.value)} pour 1 000`, card: [`L’Allemagne, première en nombre absolu, n’en accueille que ${one(germany.value)} pour 1 000.`] },
    { do: "filter", marks: ["CZE", "DEU"], card: [`Deux pays, deux lectures : le nombre et le taux.`] },
  ],
  unit: "Ukrainiens sous protection temporaire pour 1 000 habitants",
  missingLabel: "hors du compte (pays d’origine)",
  format: (v) => one(v),
  title: [
    "Par habitant, ce n’est pas l’Allemagne : la Tchéquie accueille 36,1 Ukrainiens pour 1 000 habitants",
    `La Tchéquie, pas l’Allemagne`,
  ],
  limits: [
    `Un hexagone par pays, tous de même taille : le nombre d’Ukrainiens sous protection temporaire pour 1 000 habitants en ${month}.`,
    `Un hexagone par pays, en ${month}.`,
  ],
  reading: ["Lecture : chaque pays pèse une case, quelle que soit sa taille. La disposition est dessinée à la main.", "Lecture : un pays, une case."],
  source: `Sources : Eurostat (migr_asytpsm), ${month} · population 2023, via Our World in Data`,
  alt: `Grille d’hexagones : un par pays européen. La Tchéquie est la plus foncée à ${one(top.value)} pour 1 000 ; l’Allemagne est à ${one(germany.value)}. L’Ukraine a sa case, hors du compte.`,
  check() {
    if (Math.round(top.value * 10) / 10 !== 36.1) throw new Error(`the title says 36,1 per 1 000; the data gives ${one(top.value)}`);
    if (top.key !== "CZE") throw new Error(`the title says Czechia leads per inhabitant; ${top.key} does`);
  },
};
