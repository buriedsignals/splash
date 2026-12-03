// beat.mjs (scrolly) for the worked example proof/static-germany-electricity-bridge — "Germany generated 143 TWh less
// electricity in 2024 than in 2015" — written for the Stack gesture kit: the staging is the `gestures` list.
// Every number on the plate is COMPUTED from data.json; only the title is typed (the takeaway).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localeOf } from "./locale.mjs";
import { readingsOf, storyYears } from "./readings.mjs";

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
// A year's readings, whichever way data.json lays them out — a column per source, or a row per source (readings.mjs).
const { sum } = readingsOf(table);
const RENEWABLE = ["Other renewables", "Bioenergy", "Solar", "Wind", "Hydropower"];
const FOSSIL = ["Gas", "Oil", "Coal"];
const ALL = [...RENEWABLE, "Nuclear", ...FOSSIL];
const [FIRST, LAST] = storyYears(import.meta.dirname, [2015, 2024]);
const [first, last] = [FIRST, LAST];

// Each step is (later minus earlier) of the same columns the levels add up, so opening + steps = closing.
const step = (name, cols) => ({ name, value: sum(last, cols) - sum(first, cols) });
const steps = [step("Renouvelables", RENEWABLE), step("Nucléaire", ["Nuclear"]), step("Fossile", FOSSIL)];
const opening = sum(first, ALL);
const closing = sum(last, ALL);
const fr = (v) => v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const [renew, nuclear, fossil] = steps;

export default {
  eyebrow: "Énergie · Allemagne",
  opening: { name: `${FIRST}`, value: opening },
  steps,
  closing: { name: `${LAST}`, value: closing },
  unit: "TWh",
  // The three changes bracketed with their net, the nuclear exit named, and the fossil fall laid against the
  // renewable rise.
  // One card each: the three changes bracketed with their net, the nuclear exit named, the fossil fall laid against
  // the renewable rise.
  gestures: [
    { do: "bracket", marks: steps.map((s) => s.name), note: `${fr(opening - closing)} TWh de moins`, card: `De ${fr(opening)} TWh en ${FIRST} à ${fr(closing)} en ${LAST} : ${fr(opening - closing)} TWh de moins au bout du compte.` },
    { do: "name", mark: "Nucléaire", note: `Nucléaire : −${fr(-nuclear.value)}`, card: `La sortie du nucléaire retire à elle seule ${fr(-nuclear.value)} TWh.` },
    { do: "compare", marks: ["Fossile", "Renouvelables"], note: `−${fr(-fossil.value)} contre +${fr(renew.value)}`, card: `Le fossile recule de ${fr(-fossil.value)} TWh, plus que les ${fr(renew.value)} TWh gagnés par les renouvelables.` },
  ],
  format: fr,
  title: `L’Allemagne a produit 143 TWh d’électricité de moins en 2024 qu’en 2015`,
  limits: "La sortie du nucléaire et le recul du fossile l’emportent ensemble sur la montée des renouvelables.",
  source: "Source : Ember, Energy Institute — Statistical Review of World Energy (2025), via Our World in Data",
  alt: `Diagramme en cascade de la production électrique allemande, ${FIRST} à ${LAST}, en TWh : ${fr(opening)} au départ, ${steps.map((s) => `${s.name} ${s.value > 0 ? "+" : "−"}${fr(Math.abs(s.value))}`).join(", ")}, ${fr(closing)} à l’arrivée.`,
  check() {
    if (Math.round(opening - closing) !== 143) throw new Error(`generation fell by ${fr(opening - closing)} TWh, not 143`);
  },
};
