// beat.mjs for the worked example proof/video-connected-scatter-lowcarbon — « Tous plus propres chez eux, 5 plus légers
// en Europe », told in time. Every number the video draws is COMPUTED from data.json; the entities that rose, the ones
// that moved left and the subject's two moves are found by render-beat.mjs and checked here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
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
const LOW_CARBON = ["other_renewables_generation__twh", "bioenergy_stacked_generation__twh", "solar_generation__twh", "wind_generation__twh", "hydro_generation__twh", "nuclear_generation__twh"];
const FOSSIL = ["gas_generation__twh", "oil_generation__twh", "coal_generation__twh"];
// The name a reader knows, read from data.json — never typed here: the page language's own column when the analyst
// wrote one (entity_fr on a French page), the source's entity otherwise. A typed table goes stale on any other story.
const NAME = table.columns.find((c) => /^entity_[a-z]{2}$/.test(c.name))?.name ?? "entity";
const nameOf = (code) => table.rows.find((r) => r[col("code")] === code)[col(NAME)];

// Each country's low-carbon and total generation, by year.
const reading = (code, year) => {
  const r = table.rows.find((row) => row[col("code")] === code && String(row[col("year")]) === year);
  const sum = (cols) => cols.reduce((s, c) => s + readingOf(r[col(c)]), 0);
  return { lc: sum(LOW_CARBON), total: sum(LOW_CARBON) + sum(FOSSIL) };
};
const codes = [...new Set(table.rows.map((r) => r[col("code")]))];
const group = (year) => codes.reduce((s, c) => s + reading(c, year).lc, 0);
// x: the country's weight in the group's low-carbon electricity, in %; y: the low-carbon share of its own, in %.
const state = (code, year) => ({ x: (reading(code, year).lc / group(year)) * 100, y: (reading(code, year).lc / reading(code, year).total) * 100 });
const entities = codes.map((code) => ({ name: code, label: nameOf(code), code, from: state(code, "2000"), to: state(code, "2024") }));

// The claim: every country cleaner at home, and five weigh less in the group.
const cleaner = entities.filter((e) => e.to.y > e.from.y);
const lighter = entities.filter((e) => e.to.x < e.from.x);
const n = entities.length;

export default {
  lang: "fr",
  eyebrow: "Énergie · Europe",
  entities,
  subject: "FRA",
  from: "2000",
  to: "2024",
  closeUp: 12,
  xName: `part du bas-carbone des ${n} pays, en %`,
  yName: ["bas-carbone dans sa propre électricité, en %", "bas-carbone dans son électricité, en %", "bas-carbone chez soi, en %"],
  // The two counters: `k` of the `n` that rose as the discs land, then `k` of those that moved left as they are picked.
  cleaner: (k, all) => `${k} sur ${all} plus propres`,
  cleanerLines: (k, all) => [`${k} sur ${all}`, "plus propres"],
  lighter: (k) => `${k} plus légers`,
  // Written only when a narrow frame cannot name every country: `k` of `all` named.
  named: (k, all) => `${k} des ${all} pays nommés`,
  moveUnit: "pts",
  // The title card in forms, longest first: the first is the journalist's takeaway, copied as written.
  title: ["Tous plus propres chez eux, 5 plus légers en Europe", "Plus propres chez eux, plus légers en Europe"],
  source: [
    "Source : Ember, Energy Institute – Statistical Review of World Energy (2025), via Our World in Data",
    "Source : Ember, Energy Institute, via Our World in Data",
    "Source : Ember, via Our World in Data",
  ],
  evidenceLevels: 4,
  check() {
    if (cleaner.length !== n) throw new Error(`the title says every country cleaned up at home; ${n - cleaner.length} did not`);
    if (lighter.length !== 5) throw new Error(`the title says 5 weigh less in the group; ${lighter.length} do`);
  },
};
