// A source too long to send whole, told by what code computes over ALL of it. The head of a CSV sorted by place is one
// place: the editor framed a six-station story on Corfu, a fertility story on Afghanistan (2026-12-10).
import { parseCsv } from "../../skills/storyboard/scripts/ground-claim.mjs";

type Profile = { panel?: { entity?: string | null; period?: string | null } | null };
interface Reading { name: string; at: string; value: number }

const GROUP_YEARS = 72;
const GROUPS = 40;
const tidy = (v: number) => String(Math.round(v * 1000) / 1000);
const yearOf = (at: string) => at.match(/\b(1[5-9]|20|21)\d\d/)?.[0] ?? at;
const isNumber = (c: string) => /^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(c);

function median(sorted: number[]): number {
  const h = (sorted.length - 1) / 2;
  return (sorted[Math.floor(h)]! + sorted[Math.ceil(h)]!) / 2;
}

const groupBy = (readings: Reading[], key: (r: Reading) => string) => {
  const groups = new Map<string, Reading[]>();
  for (const r of readings) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
  return groups;
};

/** A measure's lines: each group's readings per year, each group's course, or the ranking at the latest period. */
function measureLines(measure: string, readings: Reading[], coded: Set<string>): string[] {
  const byName = groupBy(readings, (r) => r.name);
  const byYear = groupBy(readings, (r) => `${r.name}, ${yearOf(r.at)}`);
  const inOrder = (rs: Reading[]) => [...rs].sort((a, b) => a.at.localeCompare(b.at, "en", { numeric: true }));
  if (byYear.size <= GROUP_YEARS && readings.length >= byYear.size * 3)
    return [
      `${measure}, each group's readings of each year:`,
      ...[...byYear].map(([key, rs]) => {
        const sorted = [...rs].sort((a, b) => a.value - b.value);
        const top = sorted.at(-1)!;
        return `- ${key}: ${rs.length} readings, min ${tidy(sorted[0]!.value)}, median ${tidy(median(sorted.map((r) => r.value)))}, max ${tidy(top.value)} (${top.at})`;
      }),
    ];
  const course = ([name, rs]: [string, Reading[]]) => {
    const o = inOrder(rs);
    const top = o.reduce((a, b) => (b.value > a.value ? b : a));
    const low = o.reduce((a, b) => (b.value < a.value ? b : a));
    return `- ${name}: ${tidy(o[0]!.value)} in ${o[0]!.at}, ${tidy(o.at(-1)!.value)} in ${o.at(-1)!.at} (highest ${tidy(top.value)} in ${top.at}, lowest ${tidy(low.value)} in ${low.at})`;
  };
  if (byName.size <= GROUPS) return [`${measure}, each group's course:`, ...[...byName].map(course)];
  const ranked = coded.size ? readings.filter((r) => coded.has(r.name)) : readings;
  const latest = inOrder(ranked).at(-1)!.at;
  const last = ranked.filter((r) => r.at === latest).sort((a, b) => b.value - a.value);
  const said = (rs: Reading[]) => rs.map((r) => `${r.name} ${tidy(r.value)}`).join(", ");
  const whole = coded.size ? [...byName].filter(([name]) => !coded.has(name)).slice(0, 15) : [];
  const extreme = ranked.reduce((a, b) => (b.value > a.value ? b : a));
  const least = ranked.reduce((a, b) => (b.value < a.value ? b : a));
  return [
    `${measure}, the highest reading of all: ${extreme.name} ${tidy(extreme.value)} in ${extreme.at}; the lowest: ${least.name} ${tidy(least.value)} in ${least.at}`,
    `${measure} in ${latest}, highest: ${said(last.slice(0, 10))}`,
    `${measure} in ${latest}, lowest: ${said(last.slice(-10).reverse())}`,
    ...(whole.length ? [`${measure}, the world and the regions:`, ...whole.map(course)] : []),
  ];
}

/** What code reads over every row of a long CSV: its columns, every group, and each measure by group. */
export function csvDigest(csv: string, profile: Profile): string {
  const [head = [], ...body] = (parseCsv(csv) as string[][]).filter((r) => r.some((c) => c.trim() !== ""));
  const columns = head.map((c) => c.trim());
  const cells = (i: number) => body.map((r) => (r[i] ?? "").trim()).filter(Boolean);
  const numeric = columns.map((_, i) => cells(i).length > 0 && cells(i).every(isNumber));
  let entity = columns.indexOf(profile.panel?.entity ?? "");
  let period = columns.indexOf(profile.panel?.period ?? "");
  if (entity < 0 || period < 0) {
    // A "month" column the profile names no panel for (Nevada's 30.5 of 2020-04, sealed5): a text column and a time
    // column whose every pair is one row.
    const time = columns.findIndex((_, i) => cells(i).length > 0 && cells(i).every((c) => /^(1[5-9]|20|21)\d\d(-\d\d){0,2}$/.test(c)));
    const named = columns.findIndex((_, i) => i !== time && cells(i).length > 0 && !numeric[i]);
    const pairs = time < 0 || named < 0 ? 0 : new Set(body.map((r) => `${r[named]}|${r[time]}`)).size;
    if (pairs && pairs === body.length) [entity, period] = [named, time];
  }
  const lines = [
    `[data.csv is ${csv.length} characters, too long to send whole. It holds ${body.length} rows; everything below is computed over all of them.]`,
    "Columns:",
    ...columns.map((name, i) => {
      const seen = [...new Set(cells(i))];
      if (numeric[i] && seen.length > 12) {
        const values = seen.map(Number);
        return `- ${name}: ${seen.length} values from ${values.reduce((a, b) => Math.min(a, b))} to ${values.reduce((a, b) => Math.max(a, b))}`;
      }
      if (i === period && seen.length > 12) {
        const o = seen.sort();
        return `- ${name}: ${seen.length} values from ${o[0]} to ${o.at(-1)}`;
      }
      return seen.length <= GROUPS ? `- ${name}: ${seen.map((v) => (numeric[i] ? v : JSON.stringify(v))).join(", ")}` : `- ${name}: ${seen.length} values, e.g. ${seen.slice(0, 8).map((v) => JSON.stringify(v)).join(", ")}`;
    }),
  ];
  if (entity >= 0 && period >= 0) {
    const code = columns.findIndex((_, i) => i !== entity && body.filter((r) => /^[A-Z]{3}$/.test((r[i] ?? "").trim())).length >= body.length * 0.6);
    const coded = new Set(code < 0 ? [] : body.filter((r) => /^[A-Z]{3}$/.test((r[code] ?? "").trim())).map((r) => r[entity]!.trim()));
    for (const m of columns.map((_, i) => i).filter((i) => numeric[i] && i !== entity && i !== period).slice(0, 3)) {
      const readings = body.filter((r) => (r[m] ?? "").trim() !== "").map((r) => ({ name: r[entity]!.trim(), at: (r[period] ?? "").trim(), value: Number(r[m]) }));
      if (readings.length) lines.push(...measureLines(columns[m]!, readings, coded));
    }
  } else lines.push("The first rows:", ...body.slice(0, 8).map((r) => r.join(",")));
  return lines.join("\n");
}

const LONG_LIST = 20;

/** A profile with its long lists shortened: one of 42,000 characters, read whole, doubled every later turn. */
export function profileDigest(text: string): string {
  const shorten = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.length > LONG_LIST
        ? [`[${v.length} items, the first 3 shown]`, ...v.slice(0, 3).map(shorten)]
        : v.map(shorten)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shorten(x)]))
        : v;
  try {
    return JSON.stringify(shorten(JSON.parse(text)), null, 1);
  } catch {
    return text;
  }
}
