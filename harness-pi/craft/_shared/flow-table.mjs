// A band out of the origin carries what data.json holds for that origin and destination. sealed6-ca-interprovincial-flow
// (Qwen3.5-9B on Osaurus, 2026-12-09) summed EVERY origin's rows into each destination and drew the sums as bands out
// of Ontario — "Alberta 78k" where the table holds Ontario → Alberta 27,623. The headline was right, so the run passed as
// faithful with a map of false figures.
//
// The check runs only when the table names its pairs by code: one column holding the origin, another holding most of
// the drawn destinations. A flow then matches one of the pair's cells, or their sum (several years, several series);
// the reverse pair is accepted too (an inflow drawn from the hub). A table in another shape is left alone.
//
// Runs in Bun only.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const TIME = /^(year|month|date|period|quarter|week|day|time)/i;

export function flowsAgainstTable(beat, here) {
  const origin = typeof beat?.origin === "string" ? beat.origin : beat?.origin?.iso;
  if (!Array.isArray(beat?.flows) || typeof origin !== "string" || !here) return;
  const file = join(here, "data.json");
  if (!existsSync(file)) return;
  let table;
  try {
    table = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return;
  }
  const cols = (table?.columns ?? []).map((c) => (typeof c === "string" ? c : c?.name));
  const rows = Array.isArray(table?.rows) ? table.rows.filter(Array.isArray) : [];
  if (!rows.length) return;
  const drawn = beat.flows
    .map((f) => ({ code: f?.iso ?? f?.code, value: Number(typeof f?.value === "number" ? f.value : f?.people), name: f?.name }))
    .filter((f) => typeof f.code === "string" && Number.isFinite(f.value));
  if (!drawn.length) return;

  let pair = null;
  for (let a = 0; a < cols.length; a++) {
    if (!rows.some((r) => r[a] === origin)) continue;
    for (let b = 0; b < cols.length; b++) {
      if (b === a) continue;
      const hit = drawn.filter((f) => rows.some((r) => r[a] === origin && r[b] === f.code)).length;
      if (hit >= Math.ceil(drawn.length / 2) && (!pair || hit > pair.hit)) pair = { a, b, hit };
    }
  }
  if (!pair) return;
  const numeric = cols
    .map((_, i) => i)
    .filter((i) => i !== pair.a && i !== pair.b && !TIME.test(String(cols[i] ?? "")) && rows.some((r) => typeof r[i] === "number"));
  const time = cols.map((_, i) => i).filter((i) => TIME.test(String(cols[i] ?? "")));
  const near = (v, c) => Math.abs(v - c) <= Math.max(0.5, Math.abs(c) * 0.005);
  // The refusal speaks to the model, in English, grouped by commas; a locale tag would print in no story's language.
  const print = (v) => {
    const [whole, part] = String(Math.round(Number(v) * 100) / 100).split(".");
    return whole.replace(/\B(?=(\d{3})+$)/g, ",") + (part ? `.${part}` : "");
  };

  const wrong = [];
  for (const f of drawn) {
    const forth = rows.filter((r) => r[pair.a] === origin && r[pair.b] === f.code);
    const back = rows.filter((r) => r[pair.b] === origin && r[pair.a] === f.code);
    if (!forth.length && !back.length) continue;
    const held = [];
    for (const set of [forth, back])
      for (const i of numeric) {
        const vals = set.map((r) => r[i]).filter((v) => typeof v === "number" && Number.isFinite(v));
        held.push(...vals);
        if (vals.length > 1) held.push(vals.reduce((s, v) => s + v, 0));
      }
    if (held.some((c) => near(f.value, c))) continue;
    // The latest rows first: a beat is most often about the last period.
    const shown = [...(forth.length ? forth : back)]
      .sort((x, y) => (time.length ? String(y[time[0]]).localeCompare(String(x[time[0]]), undefined, { numeric: true }) : 0))
      .slice(0, 3)
      .map((r) => `${numeric.map((i) => `${cols[i]} ${print(r[i])}`).join(", ")}${time.length ? ` (${time.map((i) => `${cols[i]} ${r[i]}`).join(", ")})` : ""}`)
      .join("; ");
    wrong.push(`the flow to ${f.name ? `${f.name} (${f.code})` : f.code} is ${print(f.value)}, but data.json's rows from ${origin} to ${f.code} hold ${shown}`);
  }
  if (!wrong.length) return;
  throw new Error(
    `${wrong.slice(0, 3).join("; ")}${wrong.length > 3 ? `; and ${wrong.length - 3} more` : ""} — a band out of ${origin} carries what the table holds for ${origin} → that destination: keep the rows where ${cols[pair.a]} is ${JSON.stringify(origin)} (and one ${time.length ? cols[time[0]] : "period"}), not every origin's rows added up`,
  );
}
