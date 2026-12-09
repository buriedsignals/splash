import { afterAll, describe, expect, it, setDefaultTimeout } from "bun:test";

// Every case spawns a whole render (several seconds), past bun's 5 s default.
setDefaultTimeout(180_000);
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// sealed2-wp-rwanda-top seeded (Qwen3.5-9B on Osaurus, 2026-11-26): 166 rows, a first form opening with the journalist's
// limits and a short one after; the static ladder printed the short one over nine bars and the caveats were gone.
const HARNESS = resolve(import.meta.dirname, "..");
const KIT = join(HARNESS, "craft", "static", "bar-and-column.gestures");
const SHARED = join(HARNESS, "craft", "_shared");
const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const dir = join(BENCH, "stories", `zz-limits-held-${process.pid}`);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const NAMED = "Lower or single chamber only. Country A reserves 24 of its 80 seats for women. A share of seats says nothing about power within parliament.";
const ROWS = Array.from({ length: 166 }, (_, i) => ({ name: `Country ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ""}`, value: Math.round((64 - i * 0.35) * 10) / 10 }));

function render(gestures: object[] = [{ do: "highlight", mark: "Country A", note: "64.0" }]) {
  const at = join(dir, "beats", "1");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  writeFileSync(join(dir, "PALETTE.md"), `---\nground: "#FFFFFF"\naccent: "#0B7A75"\norigin: newsroom\n---\n`);
  writeFileSync(
    join(dir, "STORYBOARD.md"),
    `---\ntakeaway: "Country A holds 64 per cent of its parliament's seats for women, the highest share of any country."\nlimits: "${NAMED}"\ncredit: "Source: IPU Parline · data 2025"\nlanguage: "en"\n---\n`,
  );
  writeFileSync(join(at, "BRIEF.md"), `---\ntype: bar\nformat: static\nmedium: chart\n---\n`);
  for (const f of readdirSync(KIT)) cpSync(join(KIT, f), join(at, f));
  for (const f of readdirSync(SHARED)) cpSync(join(SHARED, f), join(at, f));
  writeFileSync(join(at, "data.json"), JSON.stringify({ columns: [{ name: "country", type: "string" }, { name: "share", type: "number" }], rows: ROWS.map((r) => [r.name, r.value]) }));
  writeFileSync(
    join(at, "beat.mjs"),
    `import { readFileSync } from "node:fs";
import { join } from "node:path";
const data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = data.rows.map((r) => ({ name: r[0], value: r[1] }));
export default {
  eyebrow: "Parliaments · 2025",
  rows,
  gestures: ${JSON.stringify(gestures)},
  format: (v) => v.toFixed(1),
  title: "Country A holds 64 per cent of its parliament's seats for women, the highest share of any country.",
  limits: [${JSON.stringify(`${NAMED} Country A's share is 64.0%, compared with Country B at 63.3% and Country C at 62.6%.`)}, "Share of women in parliament, per cent."],
  source: "",
  alt: (drawn) => \`Bars of \${drawn.length} countries by share of women in parliament; Country A leads with 64.0.\`,
  scope: (shown, all) => \`The \${shown} largest of \${all}\`,
  check() { if (rows[0].value !== 64) throw new Error("Country A no longer holds 64"); },
};
`,
  );
  const run = Bun.spawnSync(["bun", join(at, "render-beat.mjs"), "--size", "landscape"], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  const renders = join(at, "renders");
  const svg = existsSync(renders) ? readdirSync(renders).filter((f) => f.endsWith(".svg")).map((f) => readFileSync(join(renders, f), "utf8")).join("") : "";
  return { output: `${run.stdout}${run.stderr}`, svg };
}

describe.skipIf(!existsSync(join(BENCH, "package.json")))("a static plate under the journalist's limits", () => {
  it("should print the journalist's words and draw fewer rows rather than drop them", () => {
    const { output, svg } = render();
    expect({ said: svg.includes("Lower or single chamber only"), output: output.slice(-600) }).toEqual({ said: true, output: expect.any(String) });
  });

  // The beat's "The 10 largest of 166" claims a rank, so the plate prints the count (sealed3-ur-world-map, AL).
  it("should close the beat's own scope sentence before the journalist's words", () => {
    expect(render().svg).toMatch(/10 of 166 shown\. Lower or single chamber only/);
  });

  it("should print a value on every bar the ladder kept", () => {
    expect(render().svg.includes(`>${ROWS[1].value.toFixed(1)}<`)).toBe(true);
  });

  // The seeded rerun after that fix: Qwen's name gestures printed "Cuba 55.7" beside Cuba's bar, which the axis already
  // names and the bar's own label already values.
  it("should not print a name note beside a bar its axis names and its label values", () => {
    const { svg } = render([{ do: "highlight", mark: "Country A" }, { do: "name", mark: "Country B" }]);
    expect(svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).not.toContain(`Country B ${ROWS[1].value.toFixed(1)}`);
  });

  // The next rerun: compare Cuba with Nicaragua laid Nicaragua's length in Cuba's band — two neighbours of one grey,
  // so the copy read only as a white seam through Cuba's bar — under a note "55.7 and 55.0 (Nicaragua)" that both
  // value labels already print.
  const compared = () => render([{ do: "highlight", mark: "Country A" }, { do: "compare", marks: ["Country B", "Country C"], note: `${ROWS[1].value.toFixed(1)} and ${ROWS[2].value.toFixed(1)} (Country C)` }]);

  it("should lay no copy between two neighbouring bars", () => {
    expect(compared().svg).not.toMatch(/<rect[^>]*stroke="#FFFFFF"[^>]*stroke-width="1"/i);
  });

  it("should not print a compare note that only repeats both bars' values", () => {
    expect(compared().svg).not.toContain(`(Country C)`);
  });

  it("should print a note that repeats its bar's value once", () => {
    expect(render().svg.match(/>64\.0</g)?.length).toBe(1);
  });
});
