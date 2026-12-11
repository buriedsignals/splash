// A box plot's alt text, written by the kit: the journalist's takeaway, then each group's median, lowest and highest
// reading as drawn. The students' own were false in two deliveries out of two (sealed6-gr-summer-maxima, 2026-12-11).
import { readerString } from "./reader-strings.mjs";

/** @param {{ rows: { name: string, stats: { median: number, min: number, max: number } }[], takeaway: string, unit?: string, format: (v: number) => string, language: string }} beat */
export function boxPlotAlt({ rows, takeaway, unit, format, language }) {
  const claim = takeaway.trim();
  const median = readerString("medianWord", language);
  const range = readerString("fromTo", language);
  const groups = rows.map((r) => `${r.name}: ${median} ${format(r.stats.median)}, ${range(format(r.stats.min), format(r.stats.max))}`);
  return `${readerString("boxPlotOf", language)(rows.length)} ${claim}${/[.!?…]$/.test(claim) ? "" : "."} ${groups.join("; ")}${!unit ? "" : unit.includes("(") ? ` — ${unit}` : ` (${unit})`}.`;
}
