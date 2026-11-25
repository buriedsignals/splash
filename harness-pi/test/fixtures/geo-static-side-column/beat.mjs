import { readFileSync } from "node:fs";
import { join } from "node:path";

const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (name) => table.columns.findIndex((c) => c.name === name);
const CODES = ["DEU", "CZE", "NLD", "BEL", "AUT", "MKD", "FRA", "ITA", "ESP", "POL", "SWE"];
const NAMES = ["Germany", "Czechia", "Netherlands", "Belgium", "Austria", "North Macedonia", "France", "Italy", "Spain", "Poland", "Sweden"];
const rows = CODES.map((key, i) => ({ key, name: NAMES[i], value: table.rows[i][col("recycling_rate")] }));

export default {
  eyebrow: "Recycling · Europe",
  rows,
  breaks: [20, 40, 60],
  missingLabel: "no data",
  format: (v) => `${v} %`,
  unit: "per cent",
  title: [
    "Of the eleven national agencies that reported, Germany has the highest recycling rate, at 67.8 per cent, and Macedonia has the lowest recycling rate, at 18.4 per cent.",
  ],
  limits: [
    "Recycling rate reported by eleven national agencies, March 2025; the other countries did not report.",
    "Recycling rate, eleven reporting agencies, March 2025.",
  ],
  reading: ["Reading: the colour shows a class, not a number; its limits are printed below the map.", "Reading: the colour shows a class."],
  source: "Source: national environment agencies, collected March 2025",
  alt: "Choropleth map of Europe: recycling rates reported by eleven national agencies in March 2025; Germany is highest at 67.8 per cent and North Macedonia lowest at 18.4 per cent.",
};
