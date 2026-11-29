import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed3-ur-africa-map (2026-11-28): the kits drew Europe and its neighbours only, so an African map was turned into
// a chart. Each static area kit now renders Africa's 48 countries from the shared world file; a tile or hex map
// generates its grid for the rows (the designed grid is Europe's).

const HARNESS = resolve(import.meta.dirname, "..");
const SHARED = join(HARNESS, "craft", "_shared");
const FIXTURE = join(import.meta.dirname, "fixtures", "geo-static-side-column");
const DATA = resolve(HARNESS, "..", "stories", "sealed3-ur-africa-map", "source", "data.csv");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-geo-africa-test-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const AFRICA = "DZA AGO BEN BWA BFA BDI CMR CAF TCD COD COG CIV DJI EGY GNQ ERI ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MAR MOZ NAM NER NGA RWA SEN SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE".split(" ");
const TAKEAWAY = "In 2025 Malawi and Niger were the least urban countries in Africa, 17.6 and 18.4 per cent, while Gabon was the most urban, 92.1 per cent.";

function render(kit: string, others: string[] = []) {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const f of ["PALETTE.md", "DIRECTION.md"]) cpSync(join(FIXTURE, f), join(dir, f));
  writeFileSync(join(dir, "STORYBOARD.md"), `---\ntakeaway: "${TAKEAWAY}"\ngrounding: supported\nlanguage: en\ncredit: "UN WUP via OWID"\n---\n`);
  // As the driver materialises a kit: the kit's files, then every shared file over them.
  const KIT = join(HARNESS, "craft", "static", kit);
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f), { recursive: true });
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f), { recursive: true });
  const rows = readFileSync(DATA, "utf8").trim().split("\n").slice(1).map((l) => l.split(",")).filter((r) => r[2] === "2025" && [...AFRICA, ...others].includes(r[1]));
  writeFileSync(join(at, "data.json"), JSON.stringify({ columns: [{ name: "entity", type: "text" }, { name: "code", type: "text" }, { name: "urban_share", type: "number" }], rows: rows.map((r) => [r[0], r[1], Number(r[3])]) }));
  writeFileSync(
    join(at, "beat.mjs"),
    `import { readFileSync } from "node:fs";
import { join } from "node:path";
const t = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
export default {
  eyebrow: "Urbanisation · Africa",
  rows: t.rows.map((r) => ({ key: r[1], name: r[0], value: r[2] })),
  breaks: [20, 40, 60, 80],
  missingLabel: "no data",
  format: (v) => \`\${Math.round(v)} %\`,
  unit: "urban share of the population",
  title: [${JSON.stringify(TAKEAWAY)}],
  limits: ["Share of the population living in urban areas, 2025, ${rows.length - others.length} African countries."],
  reading: ["Reading: the colour shows a class; its limits are printed in the key."],
  source: "Source: UN World Urbanization Prospects, via Our World in Data",
  alt: "Map of Africa: urban share in 2025; Malawi and Niger lowest, Gabon highest.",
};
`,
  );
  writeFileSync(join(at, "gestures.json"), JSON.stringify({ gestures: [{ do: "highlight", mark: "GAB", note: "Gabon, 92.1 per cent: the most urban" }, { do: "compare", marks: ["MWI", "NER"], note: "Malawi 17.6 %, Niger 18.4 %: the least urban" }] }));
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe", env: { ...process.env, MAPTILER_KEY: "" } });
  return { out: `${run.stdout}${run.stderr}`, code: run.exitCode };
}

describe.skipIf(!existsSync(join(BENCH, "package.json")) || !existsSync(DATA))("an African map in the static area kits", () => {
  for (const kit of ["choropleth.gestures", "cartogram-area-distortion-and-tile-cartogram.gestures", "hex-grid-spatial-binning-and-hex-cartogram.gestures"])
    it(`should draw all 48 countries with ${kit.split(".")[0].split("-")[0]}`, () => {
      const { out, code } = render(kit);
      expect([code, /48 places/.test(out), /left out/.test(out)]).toEqual([0, true, false]);
    }, 300_000);
});

// sealed4-mo-europe-map (Qwen3.5-9B, 2026-11-29): a beat passing every country of the year under a takeaway scoped to a
// region drew the whole world. The rows outside the region are left out and named; the window is the region's.
describe.skipIf(!existsSync(join(BENCH, "package.json")) || !existsSync(DATA))("rows wider than the takeaway's region", () => {
  it("should draw Africa's 48 countries and name the rows outside Africa", () => {
    const { out, code } = render("choropleth.gestures", ["USA", "BRA", "FRA"]);
    expect([code, /48 places/.test(out), /left out 3 rows outside Africa/.test(out)]).toEqual([0, true, true]);
  }, 300_000);
});
