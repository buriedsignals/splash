// One reading per thing and year, whichever way data.json lays it out: a column per thing ("Coal", "Gas" — wide), or
// a row per thing with its name in a text column and its reading in the one number column (long). A waterfall example
// read only the first, and a 12B copying it on a long table wrote `col("Coal")` three craft rounds running
// (sealed6-pl-mix-change, 2026-12-02).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const YEAR = /^(year|years|yr|rok|έτος|annee|année|an|jahr|año|ano|anno|jaar|ano)$/i;
// A cell with no reading (null, empty, "-") is a gap, NaN, never a 0: Number(null) and Number("") are 0.
const readingOf = (v) => (v === null || v === undefined || v === "" || v === "-" ? NaN : Number(v));

/**
 * readingsOf(table, where?, value?) → { at(year, name), sum(year, names) }. `where` keeps only the rows whose columns
 * hold these cells ({ Code: "DEU" }); `value` names the number column of a long table that holds more than one.
 */
export function readingsOf(table, where = {}, value) {
  const names = table.columns.map((c) => c.name);
  const listed = names.join(", ");
  const index = (name) => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`data.json has no column ${JSON.stringify(name)}; its columns are ${listed}: use one of them, as written`);
    return i;
  };
  const yearAt = names.findIndex((n) => YEAR.test(n.trim()));
  if (yearAt < 0) throw new Error(`data.json has no year column; its columns are ${listed}: pass the rows of one year instead`);
  const kept = table.rows.filter((r) => Object.entries(where).every(([k, v]) => r[index(k)] === v));
  const rowsOf = (year) => {
    const rows = kept.filter((r) => readingOf(r[yearAt]) === Number(year));
    if (!rows.length) throw new Error(`data.json has no row for ${year}${Object.keys(where).length ? ` where ${JSON.stringify(where)}` : ""}: use a year data.json holds`);
    return rows;
  };
  const at = (year, name) => {
    const rows = rowsOf(year);
    if (names.includes(name)) return readingOf(rows[0][names.indexOf(name)]);
    const key = names.findIndex((_, i) => i !== yearAt && kept.some((r) => r[i] === name));
    if (key < 0) throw new Error(`data.json has no column ${JSON.stringify(name)} and no row names it; its columns are ${listed}: name a column, or a thing a row names, as data.json writes it`);
    const numbers = names.filter((n, i) => i !== yearAt && table.columns[i].type === "number");
    const valueAt = value === undefined ? (numbers.length === 1 ? names.indexOf(numbers[0]) : -1) : index(value);
    if (valueAt < 0)
      throw new Error(`data.json names ${JSON.stringify(name)} in column ${names[key]} and has ${numbers.length} number columns (${numbers.join(", ")}): name the reading, readingsOf(table, where, "<column>")`);
    const hit = rows.find((r) => r[key] === name);
    if (!hit) throw new Error(`data.json has no ${names[key]} ${JSON.stringify(name)} for ${year}: use a year that row holds`);
    return readingOf(hit[valueAt]);
  };
  return { at, sum: (year, list) => list.reduce((t, n) => t + at(year, n), 0) };
}

/**
 * The first and last years the story's takeaway names (STORYBOARD.md two folders up), or the example's own where no
 * story is around it. A 12B kept a worked example's 2024 under a takeaway of 2015–2025 twice, and coal's fall read
 * −37.0 for −43.2 (sealed6-pl-mix-change, 2026-12-02/03).
 */
export function storyYears(here, fallback) {
  let front = "";
  try {
    front = readFileSync(join(here, "..", "..", "STORYBOARD.md"), "utf8").split("---")[1] ?? "";
  } catch {
    return fallback;
  }
  const takeaway = front.match(/^takeaway:\s*(.*)$/m)?.[1] ?? "";
  const years = [...takeaway.matchAll(/(?<!\d)(1[7-9]\d\d|20\d\d|2100)(?!\d)/g)].map((m) => Number(m[1]));
  return new Set(years).size >= 2 ? [Math.min(...years), Math.max(...years)] : fallback;
}
