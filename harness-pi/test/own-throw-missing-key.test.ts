import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importBeat } from "../craft/_shared/guards.mjs";

// sealed5-cc-asia-map (Qwen3.5-9B, Osaurus, 2026-11-30): the beat looked East Timor up as "TLM" — data.json codes it
// "TLS" — and threw its own "Missing data for Laos, East Timor, or North Korea."; the refusal was that sentence alone.
const data = {
  columns: [{ name: "entity", type: "text" }, { name: "code", type: "text" }, { name: "year", type: "number" }, { name: "pct", type: "number" }],
  rows: [["East Timor", "TLS", 2024, 19], ["Laos", "LAO", 2024, 10], ["Tokelau", "TKL", 2024, 50]],
};
const BEAT = [
  'import { readFileSync } from "node:fs";',
  'import { join } from "node:path";',
  'const table = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));',
  "const rows = table.rows.map((r) => ({ key: r[1], name: r[0], value: r[3] }));",
  'const lao = rows.find((r) => r.key === "LAO");',
  'const timor = rows.find((r) => r.key === "TLM");',
  'if (!lao || !timor) throw new Error("Missing data for Laos or East Timor.");',
  "export default { rows };",
  "",
].join("\n");

async function refusal(source = BEAT) {
  const dir = mkdtempSync(join(tmpdir(), "splash-own-"));
  writeFileSync(join(dir, "data.json"), JSON.stringify(data));
  writeFileSync(join(dir, "beat.mjs"), source);
  try {
    await importBeat(dir);
  } catch (e) {
    return String((e as Error).message);
  }
  throw new Error("beat.mjs loaded");
}

describe("a beat that throws its own error after looking up a value data.json does not hold", () => {
  it("should keep the beat's own message", async () => {
    expect(await refusal()).toContain("Missing data for Laos or East Timor.");
  });
  it("should name the closest value data.json holds, with its row", async () => {
    expect(await refusal()).toMatch(/no cell of data\.json is "TLM"[^]*closest: "TLS" \(East Timor\)/);
  });
  it("should say nothing more when every looked-up value is in data.json", async () => {
    expect(await refusal(BEAT.replace('"TLM"', '"TLS"').replace("!lao || !timor", "true"))).not.toContain("no cell of data.json");
  });
});

// sealed5-us-states-map (Qwen3.5-9B, Osaurus, 2026-11-30): data.json codes the states "US-DC", "US-SD"; the beat looked
// them up as "DC" and "SD", and the refusal named no value that works.
describe("a beat that looks a subdivision up by its code without the country prefix", () => {
  it("should name the prefixed code data.json holds, with its row", async () => {
    const states = { ...data, rows: [["District of Columbia", "US-DC", 2026, 5.4], ["South Dakota", "US-SD", 2026, 2]] };
    const dir = mkdtempSync(join(tmpdir(), "splash-own-"));
    writeFileSync(join(dir, "data.json"), JSON.stringify(states));
    writeFileSync(join(dir, "beat.mjs"), BEAT.replace('"TLM"', '"DC"'));
    const message = await importBeat(dir).then(() => "loaded", (e: Error) => e.message);
    expect(message).toMatch(/no cell of data\.json is "DC"[^]*closest: "US-DC" \(District of Columbia\)/);
  });
});
