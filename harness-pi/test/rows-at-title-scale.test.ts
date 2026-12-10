// sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-10, runs 5–7): beat.mjs drew Comtrade's raw dollars while its own
// format printed "mld USD" and its title said "102,9 mld USD z 380,3 mld USD"; refused with the exact division four
// times, never written. The division is one value that works, so code makes it.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

const TAKEAWAY = "W 2024 roku Niemcy kupiły 27,1 % polskiego eksportu towarów: 102,9 mld USD z 380,3 mld USD.";
const dir = () => {
  const root = mkdtempSync(join(tmpdir(), "splash-scale-"));
  const d = join(root, "beats", "1");
  mkdirSync(d, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: pl\ntakeaway: "${TAKEAWAY}"\n---\n`);
  return d;
};
const one = (v: number) => v.toFixed(1).replace(".", ",");
const raw = () => [
  { name: "Niemcy", value: 102929212719 },
  { name: "Czechy", value: 23189556981 },
  { name: "Inne", value: 254214417461 },
];

describe("rows drawn at another scale than the title and the beat's own format", () => {
  it("should draw the rows at the title's scale", () => {
    const b = { title: [TAKEAWAY], rows: raw(), format: (v: number) => `${one(v)} mld USD` };
    applyStoryboard(b, dir());
    expect(b.rows[0].value).toBeCloseTo(102.929, 3);
  });
  // Run 15: a format printing the raw dollars under a title in billions. The rows are divided so the parts hold the
  // title's figures, and the format multiplies back: the plate prints what it printed, never "102,9 USD".
  it("should keep printing raw dollars when the format prints them raw", () => {
    const b = { title: [TAKEAWAY], rows: raw(), format: (v: number) => `${v} USD` };
    applyStoryboard(b, dir());
    expect([Math.round(b.rows[0].value * 1000) / 1000, b.format(b.rows[0].value)]).toEqual([102.929, "102929212719 USD"]);
  });
  it("should leave rows already at the title's scale", () => {
    const b = { title: [TAKEAWAY], rows: raw().map((r) => ({ ...r, value: r.value / 1e9 })), format: (v: number) => `${one(v)} mld USD` };
    applyStoryboard(b, dir());
    expect(b.rows[0].value).toBeCloseTo(102.929, 3);
  });
  // Run 9: the format printed "USD" under a title of "mld USD"; divided alone, the rows would read "102,9 USD", a false
  // amount. The format multiplies back, so it still prints the dollars.
  it("should never print the title's figure without the title's unit", () => {
    const b = { title: [TAKEAWAY], rows: raw(), format: (v: number) => `${one(v)} USD` };
    applyStoryboard(b, dir());
    expect(b.format(b.rows[0].value)).toBe("102929212719,0 USD");
  });
  // Run 12: the format divided by 1e9 itself (`v / 1e9 + " mld USD"`) over raw rows; the plate read billions, the title
  // check compared raw values and refused. The rows are divided and the format multiplies back: what it prints is kept.
  it("should draw the rows at the title's scale when the format does the division", () => {
    const b = { title: [TAKEAWAY], rows: raw(), format: (v: number) => v / 1e9 + " mld USD" };
    applyStoryboard(b, dir());
    expect([b.rows[0].value, b.format(b.rows[0].value)]).toEqual([102.929212719, "102.929212719 mld USD"]);
  });
});

// sealed6-gr-debt-change (qwen3.5-9b, 2026-12-10): beat.mjs divided Eurostat's million euros by 1e9 ("millions to
// billions") and drew 0.000315; the guard asked for "the rate per 1,000, 10,000 or 100,000" three times. Rows a power
// of ten BELOW the title's figures are refused with that power, not rescaled: the cards computed their figures from
// the same rows.
describe("rows drawn a power of ten below the title's figures", () => {
  const GR = "Από το 2015 έως το 2025 το δημόσιο χρέος της Ελλάδας αυξήθηκε κατά 48,0 δισ. ευρώ, από 315,0 σε 363,0 δισ. ευρώ.";
  const grDir = () => {
    const root = mkdtempSync(join(tmpdir(), "splash-scale-"));
    const d = join(root, "beats", "1");
    mkdirSync(d, { recursive: true });
    writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: el\ntakeaway: "${GR}"\n---\n`);
    return d;
  };
  const shrunk = () => [
    { name: "2015", value: 0.000314987 },
    { name: "2020", value: 0.000341 },
    { name: "2025", value: 0.000363 },
  ];
  it("should be refused with the power of ten the division took too far", () => {
    const b = { title: [GR], rows: shrunk(), format: (v: number) => v.toFixed(1).replace(".", ",") };
    expect(() => applyStoryboard(b, grDir())).toThrow(/went 1e6 too far/);
  });
});
