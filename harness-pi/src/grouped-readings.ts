// The statistics a takeaway states of grouped readings (each station's daily values), when one of them is a median it
// names: "Kalamata's maximum 42.6, Larissa's median 36.4". Every group's own readings are then what the beat draws.
// Read by the menu (tools/storyboard.ts) and by the craft's opening brief (data-summary.ts). On
// sealed6-gr-summer-maxima both students missed it in 14 runs (2026-12-03/10).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "../../skills/storyboard/scripts/ground-claim.mjs";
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

/** The statistics a story's takeaway states of its frozen data, said ("Kalamata's maximum (42.6) and …"). */
export function storyStatistics(storyDir: string, takeaway: string): string | undefined {
  const file = join(storyDir, "source", "data.csv");
  if (!existsSync(file)) return undefined;
  const [columns = [], ...rows] = (parseCsv(readFileSync(file, "utf8")) as string[][]).filter((r) => r.some((c) => c.trim() !== ""));
  const read = groupedReadings(takeaway, { columns, rows });
  return read && statisticsSaid(read);
}

/**
 * Why a message that recommends another type than the harness's is not sent: undefined when it recommends the right one,
 * recommends none, or follows a type the journalist named.
 */
export function recommendationMissed(
  said: string,
  { candidates, preferred, answers }: { candidates: string[]; preferred: string; answers: string[] },
): string | undefined {
  const at = (text: string, type: string) => text.toLowerCase().indexOf(type.toLowerCase());
  const others = candidates.filter((c) => c !== preferred && at(said, c) >= 0);
  if (!others.length || others.some((c) => answers.some((a) => at(a, c) >= 0))) return undefined;
  const from = said.search(/recommend|suggest|propose/i);
  const advice = said.slice(Math.max(0, from));
  const advised = [...others, preferred].filter((c) => at(advice, c) >= 0).sort((a, b) => at(advice, a) - at(advice, b))[0];
  const alone = at(said, preferred) < 0;
  if (!alone && (from < 0 || advised === preferred)) return undefined;
  return `recommend ${preferred}, not ${others[0]}`;
}
