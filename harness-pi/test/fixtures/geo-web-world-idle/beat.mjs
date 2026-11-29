import { readFileSync } from "node:fs";
import { join } from "node:path";
const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = table.rows.map(([key, value]) => ({ key, value }));
export default {
  eyebrow: "Synthetic share",
  rows,
  breaks: [20, 50, 70, 92],
  missingLabel: "no data",
  gestures: [
    { do: "compare", marks: ["SSD", "TCD"], note: "South Sudan and Chad, the two lowest" },
    { do: "reference", value: 92, note: "92 %: above this, most countries" },
    { do: "highlight", mark: "SSD", note: "South Sudan, lowest at 5.4 %" },
    { do: "highlight", mark: "TCD", note: "Chad, second lowest at 13.4 %" },
  ],
  unit: "per cent",
  format: (v) => `${v} %`,
  title: "In 2024 South Sudan and Chad had the lowest synthetic share, 5.4 and 13.4 per cent, while 91.9 per cent of the world's people had it.",
  limits: ["Synthetic values for a test of the idle check."],
  reading: "Synthetic share, 2024.",
  source: "Synthetic",
  alt: "A world map of a synthetic share; South Sudan (5.4 %) and Chad (13.4 %) are the lowest.",
};
