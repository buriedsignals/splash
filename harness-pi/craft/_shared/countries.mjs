// Country names in a journalist's table, resolved to the ISO alpha-3 codes the map kits join on.
// Names are matched against the kit's own shapes (shapes.geojson beside it) and a short list of usual
// aliases; a name nothing matches is refused with the closest name, so a misspelling ("Belgiumm") is
// corrected in beat.mjs as a visible decision, never guessed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ALIASES, distance, norm } from "./country-names.mjs";
import { regionCodesOf } from "./admin1.mjs";
import { LANGUAGES } from "./reader-strings.mjs";

// A country written in the page's language ("Royaume-Uni") → its English name, by Intl's region names: a French beat
// refused every "Royaume-Uni" (closest: romania) through three passes (Qwen3.5-9B, gx-proportional-symbol web, 2026-11-13).
let english;
function ENGLISH() {
  if (english) return english;
  english = new Map();
  const en = new Intl.DisplayNames(["en"], { type: "region" });
  const others = LANGUAGES.filter((l) => l !== "en").map((l) => new Intl.DisplayNames([l], { type: "region" }));
  const A = 65;
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(A + i, A + j);
      const name = en.of(code);
      if (!name || name === code) continue;
      for (const d of others) {
        const local = d.of(code);
        if (local && local !== code && !english.has(norm(local))) english.set(norm(local), norm(name));
      }
    }
  return english;
}

/** name → ISO-3 for the shapes beside `dir` (the beat folder). */
export function countryIndex(dir) {
  const path = join(dir, "shapes.geojson");
  const names = new Map(Object.entries(ALIASES));
  const codes = new Set(Object.values(ALIASES));
  const spelled = new Map();
  if (existsSync(path))
    for (const f of JSON.parse(readFileSync(path, "utf8")).features ?? []) {
      const { iso, name } = f.properties ?? {};
      if (iso) codes.add(iso);
      if (iso && name) names.set(norm(name), iso);
      if (iso && name) spelled.set(iso, name);
    }
  return { names, codes, spelled };
}

/**
 * The ISO-3 code of each value in `names` (country names or codes). `rename` maps a source spelling to
 * the right name or code, for a misspelling the journalist confirms. Throws once, naming every value it
 * could not resolve with the closest known name.
 */
export function iso3Of(names, dir, rename = {}) {
  // One name gives one code: a beat called iso3Of(country, HERE) per row in a try/catch, names.map threw on the string,
  // and every row was skipped (Qwen3.5-9B, gx-proportional-symbol web, 2026-11-13).
  if (!Array.isArray(names)) return iso3Of([names], dir, rename)[0];
  const { names: index, codes, spelled } = countryIndex(dir);
  const unresolved = [];
  const fix = {};
  const out = names.map((raw) => {
    const given = rename[raw] ?? raw;
    const upper = String(given).trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(upper) && codes.has(upper)) return upper;
    const hit = index.get(norm(given)) ?? index.get(ENGLISH().get(norm(given)) ?? "");
    if (hit) return hit;
    const n = norm(given);
    let closest;
    let best = Infinity;
    for (const k of index.keys()) {
      const d = distance(n, k);
      if (d < best) [best, closest] = [d, k];
    }
    if (!(String(raw) in fix)) {
      fix[String(raw)] = spelled.get(index.get(closest)) ?? closest;
      unresolved.push(`${JSON.stringify(raw)} (closest: ${closest})`);
    }
    return null;
  });
  // A beat copied the contract example's [CODE, NAME, VALUE] onto data with no code column, and passed the
  // value column as names; the misspelling advice sent it round the same refusal twice.
  const numeric = names.filter((n) => n !== null && n !== "" && Number.isFinite(Number(n)));
  if (numeric.length)
    throw new Error(`these "country names" are numbers (${numeric.slice(0, 3).join(", ")}): beat.mjs reads the value column as the names. Read the names from the column whose cells are country names (find it by name in data.json's columns), and the value from the number column`);
  // A table of one country's regions (Swiss cantons, Polish voivodeships) is keyed by their ISO 3166-2 codes, and the
  // map draws that country as its regions (admin1.mjs). Tried only when some name is no country: "Georgia" alone stays one.
  const regions = unresolved.length ? regionCodesOf(names.map((n) => rename[n] ?? n), dir) : null;
  if (regions) {
    const missed = Object.entries(regions.closest);
    if (missed.length)
      throw new Error(`these region names match no region of ${regions.adm0} on the map: ${missed.map(([n, c]) => `${JSON.stringify(n)} (closest: ${c})`).join(", ")} — a value that works: rename { ${missed.map(([n, c]) => `${JSON.stringify(n)}: ${JSON.stringify(c)}`).join(", ")} } as iso3Of's third argument in beat.mjs, said in the standfirst; a name that is no misspelling is a row to leave out AND name in limits`);
    const codes = [...regions.codes];
    names.forEach((name, i) => { if (!(String(name) in codes)) codes[String(name)] = codes[i]; });
    return codes;
  }
  if (unresolved.length)
    throw new Error(`these country names match no country on the map: ${unresolved.join(", ")} — a value that works: rename ${JSON.stringify(fix).replace(/":"/g, '": "').replace(/","/g, '", "').replace(/^\{/, "{ ").replace(/\}$/, " }")} as iso3Of's third argument in beat.mjs, said in the standfirst; a name that is no misspelling is a row to leave out AND name in limits`);
  // The codes in the order of the names, and also keyed by each name as written: a 12B beat read codes["Germany"]
  // off the array and refused its own countries.
  names.forEach((name, i) => { if (!(String(name) in out)) out[String(name)] = out[i]; });
  return out;
}
