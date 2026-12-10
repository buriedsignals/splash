// The statistics a takeaway states of grouped readings (each station's daily values), when one of them is a median it
// names: "Kalamata's maximum 42.6, Larissa's median 36.4". Every group's own readings are then what the beat draws.
// Read by the menu (tools/storyboard.ts) and by the craft's opening brief (data-summary.ts). On
// sealed6-gr-summer-maxima both students missed it in 14 runs (2026-12-03/10).
import { readFigures } from "../craft/_shared/figures.mjs";
import { groupAggregates } from "../craft/_shared/group-aggregates.mjs";
import { saysMedian } from "../craft/_shared/stat-words.mjs";

export interface GroupedReadings {
  found: { figure: number; kind: string; column: string; group: string; count: number; year?: string }[];
  /** The column that names the groups. */
  by: string;
  years: string[];
}

export function groupedReadings(takeaway: string, table: { columns: string[]; rows: unknown[][] }): GroupedReadings | undefined {
  // A figure of a long panel is some group's median by chance (Arizona's 7.2, sealed5-us-nevada-spike).
  if (!saysMedian(takeaway)) return undefined;
  const figures = readFigures(takeaway)
    .filter((f: { glued: boolean; value: number }) => !f.glued && !(Number.isInteger(f.value) && f.value >= 1700 && f.value <= 2100))
    .map((f: { value: number }) => f.value);
  const read = groupAggregates(figures, table, takeaway) as GroupedReadings | undefined;
  const found = (read?.found ?? []).filter((f) => f.count >= 5 && f.kind !== "total");
  const kinds = new Set(found.map((f) => f.kind));
  return kinds.has("median") && kinds.size > 1 ? { ...read!, found } : undefined;
}

export const statisticsSaid = (g: GroupedReadings) => g.found.map((f) => `${f.group}'s ${f.kind} (${f.figure})`).join(" and ");
