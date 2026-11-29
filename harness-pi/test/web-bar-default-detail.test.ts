import { afterAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// The web bar kit drew a window of 12 of 172 rows and its hover read "rank 1 on 172" for the window's top row: the rank
// was counted inside the drawn rows and the count over all of them (sealed4-mo-fewest, Qwen3.5-9B, 2026-11-29).
// Reproduced on 30 synthetic rows, the takeaway naming the lowest: both must come from every row.
// The same default detail printed each row's "share of total" over mobile subscriptions per 100 people, a rate whose rows
// add up to nothing (sealed4-mo-fewest, 12B, 2026-11-29): a rate's detail carries no share.
const KIT = join(import.meta.dir, "../craft/web/bar-and-column.gestures");
const SHARED = join(import.meta.dir, "../craft/_shared");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const DIR = join(BENCH, "stories", `zz-rank-all-rows-${process.pid}`);
afterAll(() => rmSync(DIR, { recursive: true, force: true }));

const ROWS = Array.from({ length: 30 }, (_, i) => [`Place ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? "a" : ""}`, 100 - i * 2]);
const LOWEST = ROWS.at(-1)![0] as string;
const TAKEAWAY = `${LOWEST} had the lowest rate, ${(ROWS.at(-1)![1] as number).toFixed(1)}.`;
const BEAT = `
import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = data.rows.map((r) => ({ name: r[0], value: r[1] }));
export default {
  eyebrow: "Rates · Places",
  rows,
  gestures: [{ do: "highlight", mark: ${JSON.stringify(LOWEST)} }, { do: "compare", marks: ${JSON.stringify(ROWS.slice(-3).reverse().map((r) => r[0]))}, label: "The lowest against the next two" }],
  unit: "per 100 people",
  format: (v) => v.toFixed(1),
  restLabel: "The ranking alone",
  title: ${JSON.stringify(TAKEAWAY)},
  limits: "Rate per 100 people.",
  source: "Source: synthetic",
  alt: "Bars ranking the lowest places by rate.",
  check: () => {},
};
`;

let html = "";
let log = "";
function render() {
  if (html || log) return;
  const AT = join(DIR, "beats", "1");
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(AT, { recursive: true });
  writeFileSync(join(DIR, "PALETTE.md"), `---\nground: "#FFFFFF"\naccent: "#0B7A75"\norigin: newsroom\n---\n`);
  writeFileSync(join(DIR, "STORYBOARD.md"), `---\ntakeaway: "${TAKEAWAY}"\nlanguage: en\n---\n`);
  for (const dir of [KIT, SHARED]) for (const f of readdirSync(dir)) if (statSync(join(dir, f)).isFile()) cpSync(join(dir, f), join(AT, f));
  writeFileSync(join(AT, "data.json"), JSON.stringify({ columns: [{ name: "entity", type: "string" }, { name: "rate", type: "number" }], rows: ROWS }));
  writeFileSync(join(AT, "beat.mjs"), BEAT);
  const out = Bun.spawnSync(["bun", join(AT, "render-beat.mjs")], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  log = `${out.stdout}${out.stderr}`;
  const renders = join(AT, "renders");
  const page = existsSync(renders) ? readdirSync(renders).find((f) => f.endsWith(".html")) : undefined;
  html = page ? readFileSync(join(renders, page), "utf8") : "";
}

describe("the web bar kit's default detail on a window of the rows", () => {
  it("should rank the lowest drawn row last of all the rows", () => {
    render();
    const got = html.match(new RegExp(`${LOWEST} · [^"<]*?(\\d+) / (\\d+)`))?.slice(1);
    if (!got) throw new Error(log.slice(-1500));
    expect(got.join(" / ")).toBe("30 / 30");
  }, 300000);

  it("should print no share of the total for a rate per 100 people", () => {
    render();
    const detail = html.match(new RegExp(`${LOWEST} · [^"<]*`))?.[0];
    if (!detail) throw new Error(log.slice(-1500));
    expect(detail).not.toContain("%");
  }, 300000);
});
