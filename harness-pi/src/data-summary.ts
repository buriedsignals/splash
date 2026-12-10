import { existsSync, readFileSync } from "node:fs";
import { RESIDUAL } from "../craft/_shared/guards.mjs";
import { groupedReadings, statisticsSaid } from "./grouped-readings.ts";

type Table = { columns: { name: string; type: string }[]; rows: unknown[][] };

// OWID codes Kosovo OWID_KOS: a country with no ISO code, not an aggregate (same rule as guards.mjs assertNoAggregates).
const iso = (v: unknown) => /^([A-Z]{3}|OWID_KOS)$/.test(String(v ?? ""));
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Countries and aggregates told apart by a code column, said before the model writes a line: the render refuses an
 * aggregate among countries, and a 12B that met that refusal listed aggregates by hand and missed one, ten renders
 * running (sealed-itu-online-extremes, 2026-11-23). An aggregate the storyboard names stays.
 */
function aggregateLine(table: Table, told: string): string {
  const code = table.columns.findIndex((_, c) => table.rows.filter((r) => iso(r[c])).length >= table.rows.length * 0.6);
  if (code < 0) return "";
  const name = table.columns.findIndex((c, i) => i !== code && c.type !== "number");
  if (name < 0) return "";
  const others = [...new Set(table.rows.filter((r) => !iso(r[code]) && r[name]).map((r) => String(r[name])))];
  // A residual ("Areas, nes", "Bunkers") is a part no country holds, kept beside the countries (guards.mjs RESIDUAL).
  const residuals = others.filter((a) => RESIDUAL.test(a));
  const aggregates = others.filter((a) => !RESIDUAL.test(a));
  if (!aggregates.length) return "";
  const lower = told.toLowerCase();
  const toldNamed = aggregates.filter((a) => new RegExp(`(?<![\\p{L}])${escape(a.toLowerCase())}(?![\\p{L}])`, "u").test(lower));
  const named = [...toldNamed, ...residuals];
  const col = table.columns[code].name;
  const shown = aggregates.slice(0, 12).map((a) => JSON.stringify(a)).join(", ") + (aggregates.length > 12 ? `, and ${aggregates.length - 12} more` : "");
  const why = [toldNamed.length ? `${toldNamed.map((a) => JSON.stringify(a)).join(", ")}, which the storyboard names` : "", residuals.length ? `${residuals.map((a) => JSON.stringify(a)).join(", ")}, the part of the whole no country holds` : ""].filter(Boolean).join("; and ");
  const keep = named.length ? ` except ${why} — keep ${named.length > 1 ? "those rows" : "that row"} as data.json holds ${named.length > 1 ? "them" : "it"}` : "";
  // The named aggregates kept by name, in the same filter: told to keep them beside a country filter, Qwen3.5-9B guessed
  // their codes (OWID_AS for Asia's OWID_ASI) and dropped Asia from the plate (sealed2-fr-world-halved, 2026-11-26).
  const byName = named.length ? ` || ${JSON.stringify(named)}.includes(row[table.columns.findIndex((c) => c.name === "${table.columns[name].name}")])` : "";
  return `data.json mixes ${aggregates.length} aggregates (${shown}) with countries. Never draw an aggregate among countries${keep}: keep ${named.length ? "the rows to draw" : "a country row"} with .filter((row) => /^([A-Z]{3}|OWID_KOS)$/.test(row[table.columns.findIndex((c) => c.name === "${col}")])${byName}), never with a list of names you write.\n`;
}

/**
 * The few-valued text columns of data.json and their values, put in front of the craft prompt: a table with several
 * rows per year (by location, by sex) must be filtered to one series, and the 12B twice drew all of them as one line
 * before it read the columns.
 */
export function dataSummary(path: string, told: string): string {
  if (!existsSync(path)) return "";
  const table = JSON.parse(readFileSync(path, "utf8")) as Table;
  const lines = table.columns.flatMap((c, i) => {
    if (c.type === "number") return [];
    const values = [...new Set(table.rows.map((r) => r[i]).filter((v) => v !== null && v !== "").map(String))];
    return values.length > 1 && values.length <= 6 ? [`- ${c.name}: ${values.map((v) => JSON.stringify(v)).join(", ")}`] : [];
  });
  const shape = `data.json is { columns: [{ name, type }], rows: [[...]] } — each row is an ARRAY of cells in column order; read a cell as row[table.columns.findIndex((c) => c.name === "${table.columns.find((c) => c.type === "number")?.name ?? "name"}")]. Columns: ${table.columns.map((c) => c.name).join(", ")}.\n`;
  // Told to "keep ONE value" of each group, a story of every station's readings loses five stations of six.
  const readings = groupedReadings(told, { columns: table.columns.map((c) => c.name), rows: table.rows });
  if (readings) {
    const { by, years, found } = readings;
    const groups = [...new Set(table.rows.map((r) => String(r[table.columns.findIndex((c) => c.name === by)])))];
    return `${shape}${aggregateLine(table, told)}data.json has ${table.rows.length} rows: many readings of "${found[0]!.column}" for each "${by}" (${groups.slice(0, 12).map((g) => JSON.stringify(g)).join(", ")}${groups.length > 12 ? `, and ${groups.length - 12} more` : ""}). The takeaway states ${statisticsSaid(readings)}. Keep EVERY ${by}${years.length ? `, and only the rows of ${years.join(", ")}` : ""}; group the rows by ${by}, and give each group all its readings (or the statistics the takeaway names, computed over them) — never one row of data.json per ${by}.\nRead columns by name (columns.findIndex), never by a typed index.\n\n`;
  }
  return shape + aggregateLine(table, told) + (lines.length
    ? `data.json has ${table.rows.length} rows, and these text columns split them into groups. For EACH column below keep ONE value — the one covering everything (a total, "all", "both"…) unless the takeaway names a group — so each year or category has exactly one row:\n${lines.join("\n")}\nRead columns by name (columns.findIndex), never by a typed index.\n\n`
    : "\n");
}
