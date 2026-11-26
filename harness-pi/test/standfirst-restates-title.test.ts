import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyStoryboard } from "../craft/_shared/guards.mjs";

// sealed2-wp-rwanda-top seeded (12B on Osaurus, 2026-11-26): under the title "Rwanda had the highest share of women in
// parliament in 2025, 63.8 per cent, …" the standfirst closed on "Rwanda's share is 63.8 %" — the title's figure said
// again one line down, adding nothing.
const takeaway = "Rwanda had the highest share of women in parliament in 2025, 63.8 per cent, ahead of Cuba at 55.7 and Nicaragua at 55.0.";
const applied = (limits: string[], named?: string) => {
  const root = mkdtempSync(join(tmpdir(), "splash-standfirst-title-"));
  const dir = join(root, "beats", "1");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: en\ntakeaway: "${takeaway}"\n${named ? `limits: "${named}"\n` : ""}---\n`);
  const beat = { title: [takeaway], limits };
  applyStoryboard(beat, dir);
  return beat.limits;
};

describe("a standfirst sentence that only restates the title's figure", () => {
  it("should be dropped", () => {
    expect(applied(["Share of women in parliament in 2025. Rwanda's share is 63.8 %", "Share of women in parliament in 2025."])[0]).toBe("Share of women in parliament in 2025.");
  });

  it("should keep a sentence that says something the title does not", () => {
    expect(applied(["Share of women in parliament in 2025. Rwanda reserves 24 seats for women."])[0]).toBe("Share of women in parliament in 2025. Rwanda reserves 24 seats for women.");
  });

  it("should keep a form that would be left empty", () => {
    expect(applied(["Rwanda's share is 63.8 %"])[0]).toBe("Rwanda’s share is 63.8 %");
  });

  it("should keep the journalist's own sentence", () => {
    expect(applied(["Rwanda's share is 63.8 per cent. Lower chamber only."], "Rwanda's share is 63.8 per cent. Lower chamber only.")[0]).toBe("Rwanda’s share is 63.8 per cent. Lower chamber only.");
  });
});

// The same beat's alt text: a format that already prints " %" followed by a literal "%" read "highest at 63.8 %%".
describe("a unit printed twice", () => {
  it("should be printed once in a function's words", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-double-unit-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: en\ntakeaway: "${takeaway}"\n---\n`);
    const beat: any = { title: [takeaway], alt: () => "Rwanda is highest at 63.8 %%, followed by Cuba at 55.7%%." };
    applyStoryboard(beat, dir);
    expect(beat.alt()).toBe("Rwanda is highest at 63.8 %, followed by Cuba at 55.7%.");
  });
});

// sealed2-fr-world-halved seeded (12B on Osaurus, 2026-11-26): "Fertility rate in 1950 and 2023, from 4.85 to 2.25
// children per woman for the world, while Africa remains at 4.06." under a title with the same figures and every word but
// one — "remains" for "was still" — so the all-words rule printed the headline twice.
describe("a standfirst sentence that restates the title in one other word", () => {
  const title = "The world's fertility rate more than halved between 1950 and 2023, from 4.85 to 2.25 children per woman, while Africa's was still 4.06.";
  const run = (limits: string[]) => {
    const root = mkdtempSync(join(tmpdir(), "splash-standfirst-reword-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: en\ntakeaway: "${title}"\n---\n`);
    const beat = { title: [title], limits };
    applyStoryboard(beat, dir);
    return beat.limits[0];
  };

  it("should be dropped", () => {
    expect(run(["A period rate, not completed family size. Fertility rate in 1950 and 2023, from 4.85 to 2.25 children per woman for the world, while Africa remains at 4.06."])).toBe("A period rate, not completed family size.");
  });

  it("should keep a sentence on the title's figure that says more than one new thing", () => {
    expect(run(["A period rate. Africa's 4.06 is nearly twice the replacement level."])).toBe("A period rate. Africa’s 4.06 is nearly twice the replacement level.");
  });
});
