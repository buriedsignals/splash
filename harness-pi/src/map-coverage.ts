// Whether the places a takeaway names are on the local map kits at all. The kits share one world file
// (craft/_shared/shapes.geojson, Natural Earth admin-0); a kit may still carry its own. A place on none of them (an
// unrecognised territory, a sub-national region) is caught here rather than at the craft stage, an hour later.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ALIASES, norm } from "../craft/_shared/country-names.mjs";

const CRAFT = join(import.meta.dirname, "..", "craft");

let carried: { codes: Set<string>; names: Map<string, string> } | undefined;
/** Every ISO-3 code and country name in the shared or any kit's shapes.geojson, plus the usual aliases. */
export function mapCountries(): { codes: Set<string>; names: Map<string, string> } {
  if (carried) return carried;
  const codes = new Set<string>();
  const names = new Map<string, string>();
  const files = [join(CRAFT, "_shared", "shapes.geojson")];
  for (const format of readdirSync(CRAFT).filter((f) => !f.startsWith("_") && statSync(join(CRAFT, f)).isDirectory()))
    for (const kit of readdirSync(join(CRAFT, format))) files.push(join(CRAFT, format, kit, "shapes.geojson"));
  for (const path of files) {
    if (!existsSync(path)) continue;
    for (const f of JSON.parse(readFileSync(path, "utf8")).features ?? []) {
      const { iso, name } = f.properties ?? {};
      if (iso) codes.add(iso);
      if (iso && name) names.set(norm(name), iso);
    }
  }
  for (const [alias, iso] of Object.entries(ALIASES as Record<string, string>)) if (codes.has(iso)) names.set(alias, iso);
  carried = { codes, names };
  return carried;
}

let regions: Set<string> | undefined;
/** Every country name Intl knows in English, normalised: a name that is a country but on no kit's map. */
function countryNames(): Set<string> {
  if (regions) return regions;
  const en = new Intl.DisplayNames(["en"], { type: "region" });
  regions = new Set();
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(65 + i, 65 + j);
      const name = en.of(code);
      if (name && name !== code && !["EU", "EZ", "UN", "QO", "XA", "XB"].includes(code)) regions.add(norm(name));
    }
  for (const alias of Object.keys(ALIASES)) regions.add(alias);
  return regions;
}

function rowsOf(csv: string): string[][] {
  const out: string[][] = [];
  for (const line of csv.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted && c === '"' && line[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = !quoted;
      else if (c === "," && !quoted) cells.push(cell), (cell = "");
      else cell += c;
    }
    out.push([...cells, cell]);
  }
  return out;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The countries of source/data.csv that `texts` name and that no local map kit draws, in the data's order. A row's
 * ISO-3 code decides when the data has a code column; otherwise its name, and only a name Intl knows as a country
 * counts, so an aggregate ("Sub-Saharan Africa", "World") is never called off the map.
 */
export function offMapPlaces(storyDir: string, texts: string[]): string[] {
  const path = join(storyDir, "source", "data.csv");
  if (!existsSync(path)) return [];
  const [header, ...rows] = rowsOf(readFileSync(path, "utf8"));
  if (!header || !rows.length) return [];
  const said = norm(texts.filter(Boolean).join(" "));
  const share = (i: number, test: (v: string) => boolean) => rows.filter((r) => test(r[i] ?? "")).length / rows.length;
  const codeAt = header.findIndex((_, i) => share(i, (v) => /^[A-Z]{3}$/.test(v.trim())) >= 0.6);
  const textAt = header.map((_, i) => i).filter((i) => i !== codeAt && share(i, (v) => v.trim() !== "" && !Number.isFinite(Number(v))) >= 0.6);
  const { codes, names } = mapCountries();
  const off: string[] = [];
  const seen = new Set<string>();
  for (const r of rows)
    for (const i of textAt) {
      const value = (r[i] ?? "").trim();
      if (value.length < 3 || seen.has(value)) continue;
      seen.add(value);
      if (!new RegExp(`(^|[^\\p{L}\\p{N}])${escape(norm(value))}($|[^\\p{L}\\p{N}])`, "u").test(said)) continue;
      const code = codeAt >= 0 ? (r[codeAt] ?? "").trim() : "";
      if (/^[A-Z]{3}$/.test(code)) {
        if (!codes.has(code)) off.push(value);
      } else if (codeAt < 0 && !names.has(norm(value)) && countryNames().has(norm(value))) off.push(value);
    }
  return off;
}
