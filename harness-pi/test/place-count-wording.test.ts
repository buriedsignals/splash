import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

const COUNTRIES = Array.from({ length: 190 }, (_, i) => `Country ${i + 1}`);
const beatDir = (front: string, language = "en", entities = COUNTRIES) => {
  const root = mkdtempSync(join(tmpdir(), "splash-place-count-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(root, "STORYBOARD.md"),
    `---\nlanguage: ${language}\n${front}---\n`,
  );
  writeFileSync(
    join(dir, "data.json"),
    JSON.stringify({
      columns: [
        { name: "entity", type: "text" },
        { name: "value", type: "number" },
      ],
      rows: entities.map((e, i) => [e, i]),
    }),
  );
  return dir;
};
const rowsOf = (names: string[]) =>
  names.map((name, i) => ({ name, value: 100 - i }));
const TAKEAWAY = `takeaway: "In 2024 the eight places with the highest share of obese adults were all Pacific islands."\n`;

// sealed3-ob-pacific-top (12B, web): "Data reflects the highest 13 countries." over a plate that drew 12 bars of 190.
describe("a standfirst sentence that counts places the rows do not hold", () => {
  it("should not be printed when its rank count is neither the rows' nor the story's", () => {
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES),
      limits: [
        "Share of adults who are obese, 2024. Data reflects the highest 13 countries.",
      ],
    };
    applyStoryboard(beat, beatDir(TAKEAWAY));
    expect(beat.limits[0]).toBe("Share of adults who are obese, 2024.");
  });

  // sealed3-ob-europe-map (12B, static map): one row per country AND year, so "across 8955 European countries".
  it("should not print a row count as a count of countries", () => {
    const yearly = COUNTRIES.slice(0, 45).flatMap((n) =>
      Array.from({ length: 199 }, () => n),
    );
    const beat: any = {
      title: ["t"],
      rows: rowsOf(yearly),
      limits: [
        "Obese adult share in 2024, across 8955 European countries with reported data.",
        "One colour per class.",
      ],
    };
    applyStoryboard(beat, beatDir(TAKEAWAY));
    expect(beat.limits).toEqual(["One colour per class."]);
  });

  it("should keep a count of the places the rows hold", () => {
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES.slice(0, 45)),
      limits: ["Obese adult share in 2024, across 45 European countries."],
    };
    applyStoryboard(beat, beatDir(TAKEAWAY));
    expect(beat.limits[0]).toBe(
      "Obese adult share in 2024, across 45 European countries.",
    );
  });

  it("should read the part, not the whole, in a count of N of M places", () => {
    const beat: any = { title: ["t"], rows: rowsOf(COUNTRIES.slice(0, 11)), limits: ["Obesity, 2024. Only 11 of 42 countries reported."] };
    applyStoryboard(beat, beatDir(TAKEAWAY, "en", COUNTRIES.slice(0, 11)));
    expect(beat.limits[0]).toBe("Obesity, 2024. Only 11 of 42 countries reported.");
  });

  it("should not print a part the rows do not hold", () => {
    const beat: any = { title: ["t"], rows: rowsOf(COUNTRIES.slice(0, 11)), limits: ["Obesity, 2024. Only 13 of 42 countries reported."] };
    applyStoryboard(beat, beatDir(TAKEAWAY, "en", COUNTRIES.slice(0, 11)));
    expect(beat.limits[0]).toBe("Obesity, 2024.");
  });

  it("should keep a count the takeaway states", () => {
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES),
      limits: [
        "Share of obese adults, 2024; the eight places at the top are all Pacific islands.",
      ],
    };
    applyStoryboard(beat, beatDir(TAKEAWAY));
    expect(beat.limits[0]).toBe(
      "Share of obese adults, 2024; the eight places at the top are all Pacific islands.",
    );
  });

  it("should keep the journalist's own sentence", () => {
    const named = "Data reflects the highest 13 countries.";
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES),
      limits: [named],
    };
    applyStoryboard(beat, beatDir(`${TAKEAWAY}limits: "${named}"\n`));
    expect(beat.limits[0]).toBe(named);
  });

  it("should read a count in the story's language", () => {
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES),
      limits: [
        "Part des adultes obèses en 2024. Les 13 pays les plus touchés sont affichés.",
      ],
    };
    applyStoryboard(beat, beatDir(TAKEAWAY, "fr"));
    expect(beat.limits[0]).toBe("Part des adultes obèses en 2024.");
  });
});

// sealed3-ur-world-map (Qwen3.5-9B, web bars): scope "The 12 largest of 237 countries" over two windows around Japan and
// India — not the twelve largest.
describe("a scope sentence that claims a rank", () => {
  it("should print the plain count instead", () => {
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES),
      scope: (shown: number, all: number) =>
        `The ${shown} largest of ${all} countries`,
    };
    applyStoryboard(beat, beatDir(TAKEAWAY));
    expect(beat.scope(12, 237)).toBe("12 of 237 shown.");
  });

  it("should keep a scope sentence that only counts", () => {
    const beat: any = {
      title: ["t"],
      rows: rowsOf(COUNTRIES),
      scope: (shown: number, all: number) =>
        `${shown} countries of ${all} drawn`,
    };
    applyStoryboard(beat, beatDir(TAKEAWAY));
    expect(beat.scope(12, 237)).toBe("12 countries of 237 drawn");
  });
});
