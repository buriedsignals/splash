// sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-09): the standfirst's Polish sentence "Jeden pierścień to eksport do
// partnerów … 221 z 227 …" was dropped as "not in the story's language (pl)": the function-word reader had no Polish
// list, so its two "to" read as English. The count went with it and the parts guard refused the beat three times.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

const standfirst = (language: string, limits: string, named = "") => {
  const root = mkdtempSync(join(tmpdir(), "splash-pl-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: ${language}\n${named ? `limits: "${named}"\n` : ""}---\n`);
  const b: Record<string, unknown> = { source: "x", limits: [limits] };
  applyStoryboard(b, dir);
  return [b.limits].flat()[0] as string;
};

describe("a standfirst in a language the function-word lists did not hold", () => {
  it("should keep a Polish sentence on a Polish plate", () => {
    const pl = "Jeden pierścień to eksport do partnerów nazwanych w 2024; każdy łuk to udział jednego partnera. 221 z 227 partnerów.";
    expect(standfirst("pl", pl, "Wartości w dolarach amerykańskich, zgłoszone przez Polskę.")).toContain("221 z 227");
  });
  it("should still drop an English sentence from a French plate", () => {
    expect(standfirst("fr", "Une barre par pays. Each bar is one of the countries in the data.", "Valeurs en dollars des États-Unis.")).not.toContain("Each bar");
  });
  it("should still drop an English sentence from a Polish plate", () => {
    expect(standfirst("pl", "Jeden słupek na kraj. Each bar is one of the countries in the data and the rest.", "Wartości w dolarach amerykańskich, zgłoszone przez Polskę.")).not.toContain("Each bar");
  });
  // Run 9: "Aggregated across years, one year (2024); partners grouped by country." held none of the English list's words.
  it("should drop an English sentence with few function words from a Polish plate", () => {
    const pl = "Jeden pierścień to eksport do partnerów w 2024. Aggregated across years, one year (2024); partners grouped by country.";
    expect(standfirst("pl", pl, "Wartości w dolarach amerykańskich, zgłoszone przez Polskę.")).not.toContain("Aggregated");
  });
});
