import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const col = (n) => data.columns.findIndex((c) => c.name === n);
const at = (code) => data.rows.find((r) => r[col("code")] === code)[col("litres")];
const f1 = (v) => v.toFixed(1);
export default {
  eyebrow: "Bottled water · Europe",
  key: "code",
  value: "litres",
  name: "entity",
  subject: { column: "code", equals: "EST" },
  where: { year: 2024 },
  gestures: [{ do: "name", mark: "Estonia" }],
  unit: "litres per resident a week",
  format: (v) => f1(v),
  dotIs: "litres per resident a week · one circle per country",
  subjectNote: () => "Estonia",
  limitNote: (cut) => (cut.threshold > 0 ? [`Below ${f1(cut.threshold)}, not drawn.`] : [`All ${cut.total} countries drawn.`]),
  title: ["In 2024 Estonia had the lowest bottled-water use in Europe, 1.4 litres per resident a week, and Luxembourg the highest, at 7.9.", "2024: Estonia lowest in Europe at 1.4 litres a week, Luxembourg highest at 7.9"],
  limits: ["One circle per European country, its area the weekly use per resident.", "One circle per country."],
  reading: ["Reading: the circle's area is the use."],
  source: "Source: European Bottled Water Panel",
  alt: () => "Proportional circles of weekly bottled-water use per resident across Europe in 2024.",
  check() {
    if (Math.abs(at("EST") - 1.4) > 0.05) throw new Error("Estonia is not 1.4");
    if (Math.abs(at("LUX") - 7.9) > 0.05) throw new Error("Luxembourg is not 7.9");
  },
};
