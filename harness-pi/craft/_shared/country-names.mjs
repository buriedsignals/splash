// Country names to ISO alpha-3, with no file access: the usual aliases, a name's normal form and an edit distance,
// shared by countries.mjs (Node, reads shapes.geojson) and the browser-safe shape layout.
import { WORLD_ALIASES } from "./world-names.mjs";

export const ALIASES = {
  ...WORLD_ALIASES,
  holland: "NLD", netherlands: "NLD", "the netherlands": "NLD", macedonia: "MKD", "north macedonia": "MKD",
  "czech republic": "CZE", czechia: "CZE", uk: "GBR", "united kingdom": "GBR", britain: "GBR", "great britain": "GBR",
  "bosnia and herzegovina": "BIH", bosnia: "BIH", moldova: "MDA", "republic of moldova": "MDA", russia: "RUS",
  "russian federation": "RUS", turkey: "TUR", turkiye: "TUR", "türkiye": "TUR", kosovo: "XKX", slovakia: "SVK",
  "slovak republic": "SVK", ireland: "IRL", "republic of ireland": "IRL", belarus: "BLR", ukraine: "UKR",
  // UN official names, as WRI and UN datasets write them.
  "syrian arab republic": "SYR", "iran (islamic republic of)": "IRN", "islamic republic of iran": "IRN",
  "republic of korea": "KOR", "korea, republic of": "KOR", "democratic people's republic of korea": "PRK",
  "viet nam": "VNM", "lao people's democratic republic": "LAO", "united republic of tanzania": "TZA",
  "bolivia (plurinational state of)": "BOL", "venezuela (bolivarian republic of)": "VEN",
  "democratic republic of the congo": "COD", "libyan arab jamahiriya": "LBY", "state of palestine": "PSE",
  "united states of america": "USA", "republic of north macedonia": "MKD",
};

export const norm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/**
 * The code a name most likely stands for, among `features` (the map's own shapes) and the aliases: exact when a name or
 * alias matches, else the closest name, marked so the beat says it corrected a misspelling.
 */
// The world's names made a sort that measured each pair twice per comparison too slow for a table of thousands of
// rows (a bubble map's guard never returned, 2026-11-28): one name table per shape file, each distance taken once.
const tables = new WeakMap();
export function codeFor(name, features) {
  let table = tables.get(features);
  if (!table) {
    const names = new Map(Object.entries(ALIASES));
    for (const f of features) if (f.properties?.iso && f.properties?.name) names.set(norm(f.properties.name), f.properties.iso);
    table = { names, found: new Map() };
    if (features && typeof features === "object") tables.set(features, table);
  }
  const n = norm(name);
  if (table.found.has(n)) return table.found.get(n);
  let hit;
  if (table.names.has(n)) hit = { code: table.names.get(n), exact: true };
  else {
    let closest;
    let best = Infinity;
    for (const k of table.names.keys()) {
      const d = distance(n, k);
      if (d < best) [best, closest] = [d, k];
    }
    hit = closest === undefined ? undefined : { code: table.names.get(closest), exact: false, closest };
  }
  table.found.set(n, hit);
  return hit;
}

// English country name (normalised) → its names in the languages a page is written in, by Intl's region names: a French
// subject ("la Russie") named no row of data.json's English names (gx-cartogram, Qwen3.5-9B, 2026-11-23).
let locals;
export function localNames(name) {
  if (!locals) {
    locals = new Map();
    const en = new Intl.DisplayNames(["en"], { type: "region" });
    const others = ["fr", "de", "es", "it", "pt", "nl"].map((l) => new Intl.DisplayNames([l], { type: "region" }));
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(65 + i, 65 + j);
        const english = en.of(code);
        if (!english || english === code) continue;
        const set = locals.get(norm(english)) ?? new Set();
        for (const d of others) {
          const local = d.of(code);
          if (local && local !== code) set.add(local);
        }
        locals.set(norm(english), set);
      }
  }
  return [...(locals.get(norm(name)) ?? [])];
}

// Every region name Intl knows, in the page languages → its two-letter code; groupings (EU, UN…) are no country.
const GROUPINGS = new Set(["EU", "EZ", "UN", "QO", "ZZ"]);
let regionNames;
function regions() {
  if (!regionNames) {
    regionNames = new Map();
    const shown = ["en", "fr", "de", "es", "it", "pt", "nl"].map((l) => new Intl.DisplayNames([l], { type: "region" }));
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(65 + i, 65 + j);
        if (GROUPINGS.has(code)) continue;
        for (const d of shown) {
          const name = d.of(code);
          if (name && name !== code) regionNames.set(words(name), code);
        }
      }
  }
  return regionNames;
}
const words = (s) => norm(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** The two-letter code of a name that is a country's, in any page language, or undefined. */
export const regionOf = (name) => regions().get(words(name));

/** The countries a text names, whole words only: code → the name as written. */
export function regionsNamedIn(text) {
  const hay = ` ${words(text ?? "")} `;
  const found = new Map();
  for (const [name, code] of regions()) if (name.length > 3 && hay.includes(` ${name} `) && !found.has(code)) found.set(code, name);
  return found;
}

// The world and its continents and subregions (UN M49), which Intl names as it names countries.
const M49 = ["001", "002", "005", "009", "011", "013", "014", "015", "017", "018", "019", "021", "029", "030", "034", "035", "039", "053", "054", "057", "061", "142", "143", "145", "150", "151", "154", "155", "202", "419"];
let places;
/**
 * A country's or a world region's name, in any page language, said in `language`; undefined for a word that names no
 * place, or one already said so. An English chart's eyebrow read "Urbanisation · Monde" (sealed3-ur-china-india,
 * Qwen3.5-9B, 2026-11-27).
 */
export function placeNameIn(name, language) {
  const code = placeCode(name);
  if (!code) return undefined;
  let said;
  try {
    said = new Intl.DisplayNames([language], { type: "region" }).of(code);
  } catch {
    return undefined;
  }
  if (!said || said === code || words(said) === words(name)) return undefined;
  return said[0].toUpperCase() + said.slice(1);
}

/** Every name of a country or world region in the page languages, from any one of them; [] for no place. */
const namesOf = new Map();
export function placeNamesOf(name) {
  const code = placeCode(name);
  if (!code) return [];
  if (!namesOf.has(code)) namesOf.set(code, [...new Set(PAGE_LANGUAGES.map((l) => new Intl.DisplayNames([l], { type: "region" }).of(code)).filter((n) => n && n !== code))]);
  return namesOf.get(code);
}

const PAGE_LANGUAGES = ["en", "fr", "de", "es", "it", "pt", "nl"];
function placeCode(name) {
  if (!places) {
    places = new Map();
    const shown = ["en", "fr", "de", "es", "it", "pt", "nl"].map((l) => new Intl.DisplayNames([l], { type: "region" }));
    const codes = [...M49];
    for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) codes.push(String.fromCharCode(65 + i, 65 + j));
    for (const code of codes) {
      if (GROUPINGS.has(code)) continue;
      for (const d of shown) {
        const said = d.of(code);
        if (said && said !== code && !places.has(words(said))) places.set(words(said), code);
      }
    }
  }
  return places.get(words(name));
}
