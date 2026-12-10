// Preloaded into every beat render (bun --preload). data.json is { columns: [{ name }], rows: [[…]] } and a row is a
// list, yet the students read r.lat, r["entity"], p.name: in the 2026-11-21 repair replay that one misreading crashed
// locator, cartogram and proportional-symbol beats ("undefined is not an object (evaluating 'p.lat')") and the
// professor could not always find it. Every parsed table's rows also answer by column name, so both readings work.
// The names are non-enumerable: a row still serialises, spreads and iterates as the list data.json holds.
import { countryNameOf } from "../craft/_shared/locale.mjs";

// The UN's qualified country names ("Netherlands (Kingdom of the)", "Korea (Republic of)") read as the press name in the
// story's language, matched to a country code in the same row whose name holds the stem: a bare stem would lose South
// Korea and the DR Congo. A name no code in its row matches stands as written. data.json itself is not touched.
// sealed6-syria-refugees-flow rerun (Qwen3.5-9B, 2026-12-10) printed UNHCR's form on the delivered scrolly.
const QUALIFIED = /^(.+?)\s*\(([^()]*\b(?:of|the)\b[^()]*)\)\s*$/i;
const fold = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function pressNames(row, here) {
  const codes = row.filter((c) => typeof c === "string" && /^[A-Z]{3}$/.test(c) && countryNameOf(undefined, c));
  if (!codes.length) return;
  row.forEach((cell, i) => {
    const m = typeof cell === "string" ? cell.match(QUALIFIED) : null;
    if (!m) return;
    const word = fold(m[1]).split(/\s+/)[0];
    const code = codes.find((c) => fold(countryNameOf(undefined, c)).split(/[\s-]+/).includes(word));
    if (code) row[i] = countryNameOf(here, code) ?? cell;
  });
}

const taken = new Set([...Object.getOwnPropertyNames(Array.prototype), "length"]);

export function nameRows(table) {
  if (!table || typeof table !== "object" || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return table;
  const names = table.columns.map((c) => (typeof c === "string" ? c : c?.name));
  for (const row of table.rows) {
    if (!Array.isArray(row)) continue;
    pressNames(row, process.cwd());
    names.forEach((name, i) => {
      if (typeof name !== "string" || !name || taken.has(name) || /^\d+$/.test(name) || Object.hasOwn(row, name)) return;
      Object.defineProperty(row, name, {
        get: () => row[i],
        set: (v) => {
          row[i] = v;
        },
        enumerable: false,
        configurable: true,
      });
    });
  }
  return table;
}
