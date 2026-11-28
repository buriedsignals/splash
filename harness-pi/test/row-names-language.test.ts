import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed3-ob-france-etats-unis (Qwen3.5-9B on Osaurus, 2026-11-27): a French chart printed "Marshall Islands" and
// "North Macedonia", data.json's English names, beside the French names the beat had translated itself.
const beatDir = (language: string) => {
  const root = mkdtempSync(join(tmpdir(), "splash-row-names-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "La France reste loin des États-Unis."\nlanguage: ${language}\n---\n`);
  return dir;
};
const beatOf = () => ({
  rows: [{ name: "Marshall Islands", value: 52 }, { name: "Kuwait (2024)", value: 45 }, { name: "France", value: 10 }],
  gestures: [{ do: "highlight", marks: ["Marshall Islands"] }, { do: "compare", marks: ["Kuwait (2024)", "France"] }],
});

describe("the row names of a chart in another language than English", () => {
  it("should name a country in the story's language", () => {
    const beat = beatOf();
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.rows[0].name).toBe("Îles Marshall");
  });

  it("should keep what follows a country's name", () => {
    const beat = beatOf();
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.rows[1].name).toBe("Koweït (2024)");
  });

  it("should point the gestures at the renamed rows", () => {
    const beat = beatOf();
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.gestures.map((g) => g.marks)).toEqual([["Îles Marshall"], ["Koweït (2024)", "France"]]);
  });

  it("should say the new name in the words a gesture prints", () => {
    const beat = { ...beatOf(), gestures: [{ do: "annotate", mark: "Marshall Islands", note: "Marshall Islands, en tête : 52" }] };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.gestures[0].note).toBe("Îles Marshall, en tête : 52");
  });

  it("should point a field that names a row at the renamed row", () => {
    const beat = { ...beatOf(), subject: "Marshall Islands" };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.subject).toBe("Îles Marshall");
  });

  // gx-bullet-scrolly seeded (12B on Osaurus, 2026-11-23): the beat printed its own French label and keyed a lookup on
  // the English name ("no French article recorded for Allemagne" once the name was rewritten under it, 2026-11-28).
  it("should keep the name of a row that prints its own label", () => {
    const beat = { rows: [{ name: "Germany", label: "Allemagne", value: 40 }] };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.rows[0].name).toBe("Germany");
  });

  it("should name a row's printed label in the story's language", () => {
    const beat = { rows: [{ name: "Germany", label: "Germany", value: 40 }] };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.rows[0].label).toBe("Allemagne");
  });

  it("should leave a gesture pointed at a labelled row's name", () => {
    const beat = { rows: [{ name: "Germany", label: "Allemagne", value: 40 }], gestures: [{ do: "highlight", marks: ["Germany"] }] };
    applyStoryboard(beat, beatDir("fr"));
    expect(beat.gestures[0].marks).toEqual(["Germany"]);
  });

  it("should leave an English chart's names as data.json gives them", () => {
    const beat = beatOf();
    applyStoryboard(beat, beatDir("en"));
    expect(beat.rows.map((r) => r.name)).toEqual(["Marshall Islands", "Kuwait (2024)", "France"]);
  });
});
