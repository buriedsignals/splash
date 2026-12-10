// Which group's aggregate each figure is, over a table holding many rows per group (a station's daily readings). Read
// by the render's refusals (guards.mjs) and by the storyboard's menu (src/tools/storyboard.ts). Pure.
const fold = (t) => String(t).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const cellNumber = (v) => (typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
const isYear = (v) => Number.isInteger(cellNumber(v)) && cellNumber(v) >= 1700 && cellNumber(v) <= 2100;

// A day a station did not report is an empty cell: it drops out of the statistic, not the column out of the table.
const blank = (v) => v === null || v === undefined || String(v).trim() === "";

/**
 * @param figures the figures a sentence states
 * @param table   { columns: names, rows: arrays of cells (numbers, or their text) }
 * @returns { found: [{ figure, kind, column, group, count, year }], by: the group column, years } or undefined
 */
export function groupAggregates(figures, table, headline) {
  const { columns } = table;
  const rows = (table.rows ?? []).filter(Array.isArray);
  if (rows.length < 4) return undefined;
  // A table by year holds each year's level in a row of its own: a figure there is a row, not an aggregate (coal's
  // 130.5 of 2015 read as "the maximum of Coal's rows", sealed6-pl-mix-change).
  if (columns.some((_, k) => rows.every((r) => isYear(r[k])))) return undefined;
  const said = fold(headline);
  const isDate = (k) => rows.every((r) => typeof r[k] === "string" && /^\d{4}-\d{2}(-\d{2})?/.test(r[k]));
  const dateAt = columns.findIndex((_, k) => isDate(k));
  // The rows are the year the title names, where a date column has one ("Το καλοκαίρι του 2024" over five summers).
  const years = dateAt < 0 ? [] : [...new Set([...said.matchAll(/(?<!\d)(1[7-9]\d\d|20\d\d)(?!\d)/g)].map((m) => m[1]))];
  const subsets = [...years.map((y) => ({ year: y, rows: rows.filter((r) => String(r[dateAt]).startsWith(y)) })), { year: undefined, rows }];
  const text = (k) => !isDate(k) && rows.every((r) => typeof r[k] === "string" && Number.isNaN(cellNumber(r[k])));
  const distinct = (k) => new Set(rows.map((r) => r[k])).size;
  // The groups are the table's things (stations, countries), fewest first: a date with several rows is no group.
  const groups = columns.map((_, k) => k).filter((k) => text(k) && distinct(k) > 1 && distinct(k) <= rows.length / 2).sort((a, b) => distinct(a) - distinct(b));
  if (!groups.length) return undefined;
  const numbers = columns.map((_, k) => k).filter((k) => {
    const held = rows.map((r) => r[k]).filter((v) => !blank(v));
    return held.length > 0 && held.every((v) => Number.isFinite(cellNumber(v)) && !isYear(v));
  });
  const decimals = (n) => String(n).split(".")[1]?.length ?? 0;
  const g = groups[0];
  const read = (figure) => {
    for (const subset of subsets)
      for (const group of new Set(subset.rows.map((r) => r[g])))
        for (const j of numbers) {
          const xs = subset.rows.filter((r) => r[g] === group).map((r) => cellNumber(r[j])).filter(Number.isFinite).sort((a, b) => a - b);
          if (xs.length < 2) continue;
          const total = xs.reduce((a, b) => a + b, 0);
          const median = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
          const aggregates = { maximum: xs.at(-1), minimum: xs[0], median, mean: total / xs.length, total };
          const kind = Object.keys(aggregates).find((k) => Math.abs(aggregates[k] - figure) <= 0.5 * 10 ** -decimals(figure) + 1e-9);
          if (kind) return { figure, kind, column: columns[j], group, count: xs.length, year: subset.year };
        }
    return undefined;
  };
  const found = figures.map(read).filter(Boolean);
  return found.length ? { found, by: columns[g], years } : undefined;
}
