import { readFileSync } from "node:fs";
import { join } from "node:path";

const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = table.rows.map(([name, key, value]) => ({ key, name, value }));

export default {
  eyebrow: "Clean cooking · Asia",
  rows,
  breaks: [25, 50, 75],
  missingLabel: "no data",
  format: (v) => `${v} %`,
  unit: "per cent",
  title: ["In 2024 Laos, Timor-Leste and North Korea had the lowest shares of people cooking with clean fuels in Asia, 10, 19 and 22 per cent, against India's 70 per cent."],
  limits: ["Share of the population cooking mainly with clean fuels and technologies, 2024, 21 Asian countries.", "Clean cooking share, 2024."],
  reading: ["Reading: the colour shows a class, not a number; its limits are printed below the map.", "Reading: the colour shows a class."],
  source: "Source: test fixture, synthetic figures",
  alt: "Choropleth map of Asia: Laos 10 per cent, Timor-Leste 19 per cent and North Korea 22 per cent have the lowest clean cooking shares; India is at 70 per cent.",
};
