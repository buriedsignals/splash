// Synthetic test beat: a Latin American hex cartogram with no grid of its own (plan U17).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (name) => table.columns.findIndex((c) => c.name === name);
const [CODE, PEOPLE, POP] = [col("code"), col("people"), col("population")];
const hosts = table.rows.map((r) => ({ code: r[CODE], rate: (r[PEOPLE] / r[POP]) * 1000 }));
const top = [...hosts].sort((a, b) => b.rate - a.rate)[0];
const one = (v) => v.toFixed(1);

export default {
  eyebrow: "Migration · Latin America",
  key: "code",
  value: "people",
  per: "population",
  perBase: 1000,
  where: {},
  subject: "URY",
  unmeasured: [],
  drop: [],
  breaks: [2, 5, 10, 20],
  unit: "refugees per 1,000 inhabitants",
  format: (v) => one(v),
  title: [
    "Uruguay hosts 30.0 refugees per 1,000 inhabitants, the highest rate of the sixteen Latin American countries.",
    `Uruguay hosts ${one(top.rate)} refugees per 1,000 inhabitants`,
    "Uruguay leads per inhabitant",
  ],
  limits: ["One hexagon per country, all the same size, arranged roughly as the map: the colour is refugees per 1,000 inhabitants.", "One hexagon per country."],
  reading: ["Reading: every country weighs one cell, whatever its size.", "One cell per country."],
  source: "Source: test fixture, synthetic figures",
  alt: `Hex grid: one hexagon per Latin American country. Uruguay is the darkest at ${one(top.rate)} refugees per 1,000 inhabitants.`,
  check() {
    if (top.code !== "URY") throw new Error(`the title says Uruguay leads; ${top.code} does`);
    if (Math.round(top.rate * 10) / 10 !== 30) throw new Error(`the title says 30.0; the data gives ${one(top.rate)}`);
  },
};
