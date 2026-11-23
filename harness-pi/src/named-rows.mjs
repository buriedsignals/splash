// Preloaded into every beat render (bun --preload). data.json is { columns: [{ name }], rows: [[…]] } and a row is a
// list, yet the students read r.lat, r["entity"], p.name: in the 2026-11-21 repair replay that one misreading crashed
// locator, cartogram and proportional-symbol beats ("undefined is not an object (evaluating 'p.lat')") and the
// professor could not always find it. Every parsed table's rows also answer by column name, so both readings work.
// The names are non-enumerable: a row still serialises, spreads and iterates as the list data.json holds.
const taken = new Set([...Object.getOwnPropertyNames(Array.prototype), "length"]);

export function nameRows(table) {
  if (!table || typeof table !== "object" || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return table;
  const names = table.columns.map((c) => (typeof c === "string" ? c : c?.name));
  for (const row of table.rows) {
    if (!Array.isArray(row)) continue;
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
