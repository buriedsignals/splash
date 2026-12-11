import { beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  applyStoryboard,
  assertDrawsClaimColumn,
  assertHeadlineNumbersDrawn,
  assertLegibleLabels,
  assertTicksSayTheirValue,
  assertNoAggregates,
  assertOnePeriodPerName,
  errorText,
  assertFigureMatchesValue,
  figureRefusal,
  importBeat,
  legibleFormat,
  printable,
  titleDecimals,
  runCheck,
} from "../craft/_shared/guards.mjs";

let beat: string;

beforeAll(() => {
  const story = mkdtempSync(join(tmpdir(), "splash-guards-"));
  beat = join(story, "beats", "1");
  mkdirSync(beat, { recursive: true });
  writeFileSync(
    join(story, "STORYBOARD.md"),
    `---\nclaimColumn: "co2_t"\n---\n`,
  );
  writeFileSync(
    join(beat, "data.json"),
    JSON.stringify({
      columns: [
        { name: "country", type: "text" },
        { name: "co2_t", type: "number" },
      ],
      rows: [
        ["A", 11_700_000_000],
        ["B", 4_900_000_000],
      ],
    }),
  );
});

describe("assertDrawsClaimColumn", () => {
  it("should accept the claim column drawn in a power-of-ten unit (tonnes as billions)", () => {
    expect(() => assertDrawsClaimColumn([11.7, 4.9], beat)).not.toThrow();
  });

  it("should refuse values the claim column does not hold at any one scale", () => {
    expect(() => assertDrawsClaimColumn([11.7, 3.2], beat)).toThrow(
      /draws values that column does not hold/,
    );
  });
});

describe("assertDrawsClaimColumn beside a comparison series", () => {
  const story = () => {
    const root = mkdtempSync(join(tmpdir(), "splash-claim-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nclaimColumn: "pedelec"\n---\n`,
    );
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "year" },
          { name: "pedelec" },
          { name: "bicycle" },
          { name: "cars" },
        ],
        rows: [
          [2015, "36", "357", 1500],
          [2024, "195", "250", 1165],
          [2025, "214", "248", 1210],
        ],
      }),
    );
    return dir;
  };

  it("should accept the claim column drawn beside one other column of data.json (the storyboard's comparison)", () => {
    expect(() =>
      assertDrawsClaimColumn([36, 195, 214, 357, 250, 248], story()),
    ).not.toThrow();
  });

  it("should still refuse a plate that draws none of the claim column", () => {
    expect(() => assertDrawsClaimColumn([357, 250, 248], story())).toThrow(
      /draws values that column does not hold/,
    );
  });

  it("should still refuse values no column of data.json holds", () => {
    expect(() =>
      assertDrawsClaimColumn([36, 195, 214, 999, 888], story()),
    ).toThrow(/draws values that column does not hold \(999, 888\)/);
  });
});

// sealed5-us-nevada-spike (Qwen3.5-9B, 2026-11-30): rows with an empty unemployment_rate went through Number(null) and
// were drawn as 0; the refusal said "draw unemployment_rate's values", which the beat already did.
describe("assertDrawsClaimColumn on empty cells", () => {
  const story = () => {
    const root = mkdtempSync(join(tmpdir(), "splash-empty-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, "STORYBOARD.md"), `---\nclaimColumn: "rate"\n---\n`);
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({ columns: [{ name: "month" }, { name: "rate" }], rows: [["2020-03", 7.2], ["2020-04", 30.5], ["2020-05", null]] }),
    );
    return dir;
  };
  it("should name empty cells drawn as 0 and the filter that drops them", () => {
    expect(() => assertDrawsClaimColumn([7.2, 30.5, 0], story())).toThrow(/1 row of data\.json holds? no rate.*drawn as 0.*\.filter\(\(r\) => r\[.*\] !== null/);
  });
});

describe("assertDrawsClaimColumn on a ratio", () => {
  const story = () => {
    const root = mkdtempSync(join(tmpdir(), "splash-ratio-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nclaimShape: "none"\nclaimRatio: "beds / people"\n---\n`,
    );
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [{ name: "region" }, { name: "beds" }, { name: "people" }],
        rows: [
          ["A", 21400, 5510000],
          ["B", 17800, 4400000],
          ["C", 9800, 2440000],
        ],
      }),
    );
    return dir;
  };

  it("should accept the ratio drawn per 10,000, rounded", () => {
    expect(() =>
      assertDrawsClaimColumn([38.8, 40.5, 40.2], story()),
    ).not.toThrow();
  });

  it("should refuse the numerator drawn under a per-resident claim, naming the division", () => {
    expect(() => assertDrawsClaimColumn([21400, 17800, 9800], story())).toThrow(
      /beds divided by people.*21400/,
    );
  });
});

describe("assertHeadlineNumbersDrawn", () => {
  it("should read a nineteenth-century year in the title as a year, not a figure", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "World population passed 8 billion, from 1 billion in 1858",
        [1, 8],
      ),
    ).not.toThrow();
  });

  it("should still refuse a title whose figures are not drawn", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Pedelec deaths rose from 36 to 214",
        [17, 60, 119],
      ),
    ).toThrow(/the title states/);
  });

  // sealed-cm-africa-gap, Qwen (2026-11-23): "fell by 59 per cent … the world's 60 per cent" was read as two rates
  // the line must draw, and the gesture kit refused three times.
  it("should read a share spelled 'per cent' like one written with %", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Child mortality in Africa fell by 59 per cent, about as fast as the world's 60 per cent",
        Array.from({ length: 35 }, (_, i) => 16.4 - i * 0.28),
      ),
    ).not.toThrow();
  });

  it("should read 'pour cent' and 'procent' the same way", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("La mortalité a baissé de 59 pour cent, 60 procent ailleurs", Array.from({ length: 35 }, (_, i) => 16.4 - i * 0.28)),
    ).not.toThrow();
  });

  it("should still check a spelled-out share where the marks are shares", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("Online use reached 59 per cent", Array.from({ length: 35 }, (_, i) => 12 + i * 0.5), "marks", undefined, { percent: true }),
    ).toThrow(/the title states 59/);
  });
});

describe("applyStoryboard", () => {
  it("should refuse a beat.mjs with no default export, saying how to write one", () => {
    expect(() => applyStoryboard(undefined, beat)).toThrow(
      /beat\.mjs has no default export.*export default \{/,
    );
  });

  // gx-bullet web (Qwen3.5-9B, 2026-11-13): detail(r) read r.parts, which the kit never passes; three renders refused
  // with a bare "undefined is not an object (evaluating 'r.parts.map')" and the session stopped on the same failure.
  it("should name the field and the keys it receives when a beat function reads one the kit never passes", () => {
    const b = {
      detail: (r: { parts: string[] }) => r.parts.map(String).join(", "),
    };
    applyStoryboard(b, mkdtempSync(join(tmpdir(), "splash-fn-")));
    expect(() =>
      b.detail({ name: "Pologne", before: 1, after: 2 } as never),
    ).toThrow(
      /detail\(…\) failed: .*parts.*detail receives \{ name, before, after \}/,
    );
  });

  // gx-small-multiples web (Qwen3.5-9B, gx-small-multiples-web-seeded-osaurus-qwen-1794854958407): detail called the
  // example's rank(p.rank) helper without copying its const rank = …; the refusal listed rank among the keys detail
  // receives, and the same refusal came back twice.
  it("should say a bare name that is also a received key is a function beat.mjs must define", () => {
    const b = {
      detail: (p: { rank: number }) =>
        `${(globalThis as any).eval("rank")(p.rank)}`,
    };
    applyStoryboard(b, mkdtempSync(join(tmpdir(), "splash-fn-")));
    expect(() => b.detail({ name: "Suède", rank: 1 } as never)).toThrow(
      /p\.rank is the number[\s\S]*const rank = /,
    );
  });

  it("should leave a check's own refusal word for word", () => {
    const b = {
      check() {
        throw new Error("the biggest gain is France's, not Poland's");
      },
    };
    applyStoryboard(b, mkdtempSync(join(tmpdir(), "splash-fn-")));
    expect(() => b.check()).toThrow(
      /^the biggest gain is France's, not Poland's$/,
    );
  });

  // gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13): the takeaway's "d’un" was typed "d'un", three renders
  // refused a difference the model cannot see, and the session stopped on the same failure.
  it("should take a title that differs from the takeaway only by its apostrophes, and print the journalist's own", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-quote-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Un tiers d’Europe, « en bas »"\n---\n`,
    );
    const b: Record<string, unknown> = {
      title: ['Un tiers d\'Europe, "en bas"', "Un tiers d’Europe"],
    };
    applyStoryboard(b, dir);
    expect(b.title).toEqual([
      "Un tiers d’Europe, « en bas »",
      "Un tiers d’Europe",
    ]);
  });

  // gx-calendar-heatmap scrolly (Qwen3.5-9B, mvq53): "d’affilée" came back as "d'af\uFB01lée", the "fi" ligature its
  // tokenizer writes, and three renders refused a title the reader could not tell apart from the takeaway.
  it("should take a title that differs from the takeaway only by a ligature, and print the journalist's own", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-ligature-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Genève a tenu 31 jours d’affilée au-dessus de 20 °C en 2024"\n---\n`,
    );
    const b: Record<string, unknown> = {
      title: [
        "Genève a tenu 31 jours d'af\uFB01lée au-dessus de 20 °C en 2024",
      ],
    };
    applyStoryboard(b, dir);
    expect(b.title).toEqual([
      "Genève a tenu 31 jours d’affilée au-dessus de 20 °C en 2024",
    ]);
  });

  // gx-calendar-heatmap scrolly (Qwen3.5-9B, mvq54): once the ligature folded, the next render typed "afilée", one
  // letter short. A slip of a letter or two, with every figure the takeaway's, is the takeaway mistyped.
  it("should take a title one letter off the takeaway, its figures intact, and print the journalist's own", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-typo-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Genève a tenu 31 jours d’affilée au-dessus de 20 °C en 2024"\n---\n`,
    );
    const b: Record<string, unknown> = {
      title: ["Genève a tenu 31 jours d'afilée au-dessus de 20 °C en 2024"],
    };
    applyStoryboard(b, dir);
    expect(b.title).toEqual([
      "Genève a tenu 31 jours d’affilée au-dessus de 20 °C en 2024",
    ]);
  });

  it("should print the takeaway in place of a title one figure off it", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-typo-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Genève a tenu 31 jours d’affilée au-dessus de 20 °C en 2024"\n---\n`,
    );
    const b: Record<string, unknown> = {
      title: ["Genève a tenu 37 jours d’affilée au-dessus de 20 °C en 2024"],
    };
    applyStoryboard(b, dir);
    expect((b.title as string[])[0]).toBe("Genève a tenu 31 jours d’affilée au-dessus de 20 °C en 2024");
  });

  // gx-cartogram web (12B, 2026-11-14): the headline guard refused the takeaway's "44,9 %", which data.json cannot
  // derive, and offered the title without that clause; this guard then demanded the clause back, and the session
  // spent its passes between the two.
  const twoClauses = (root: string) =>
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Compté par pays, le bas-carbone européen est à 65,1 % ; compté au kilomètre carré, à 44,9 %"\n---\n`,
    );
  it("should take a title that keeps the takeaway's clauses but drops one stating a figure", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-clause-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    twoClauses(root);
    const b = {
      title: "Compté par pays, le bas-carbone européen est à 65,1 %",
    };
    expect(() => applyStoryboard(b, dir)).not.toThrow();
  });

  // gx-cartogram video (Qwen3.5-9B, mvq75): the storyboard kept one clause, the model titled with the article's two;
  // the refusal said "not computed" of a literal title, and the next edit kept the same title.
  it("should print the takeaway when the title is the takeaway with a clause added after it", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-clause-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Compté par pays, le bas-carbone européen est à 65,1 %"\n---\n`,
    );
    const b = {
      title: [
        "Compté par pays, le bas-carbone européen est à 65,1 % ; compté au kilomètre carré, à 44,9 %",
        "Compté par pays : 65,1 %",
      ],
    };
    applyStoryboard(b, dir);
    expect(b.title).toEqual([
      "Compté par pays, le bas-carbone européen est à 65,1 %",
      "Compté par pays : 65,1 %",
    ]);
  });

  it("should print the takeaway in place of a title that runs on past it without a clause break", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-clause-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Le bas-carbone est à 65"\n---\n`,
    );
    const b: Record<string, unknown> = { title: "Le bas-carbone est à 65,1 %" };
    applyStoryboard(b, dir);
    expect(b.title).not.toBe("Le bas-carbone est à 65,1 %");
  });

  it("should print the takeaway in place of a title that drops a clause stating no figure", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-clause-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Le bas-carbone est à 65,1 % ; l'Est reste au charbon"\n---\n`,
    );
    const b: Record<string, unknown> = { title: "Le bas-carbone est à 65,1 %" };
    applyStoryboard(b, dir);
    expect(b.title).not.toBe("Le bas-carbone est à 65,1 %");
  });

  it("should print the takeaway in place of a title that rewrites a kept clause", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-clause-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    twoClauses(root);
    const b: Record<string, unknown> = { title: "Par pays, le bas-carbone est à 65,1 %" };
    applyStoryboard(b, dir);
    expect(b.title).not.toBe("Par pays, le bas-carbone est à 65,1 %");
  });

  // A shorter form that loses the claim is dropped, not refused (gx-dot-density scrolly, Qwen3.5-9B, mvq82–83):
  // the beat's title becomes the value the refusal used to offer, and the note says why.
  const noteOf = (f: () => void) => {
    const said: string[] = [];
    const log = console.log;
    console.log = (...a: unknown[]) => void said.push(a.join(" "));
    try {
      f();
    } finally {
      console.log = log;
    }
    return said.join("\n");
  };

  // gx-proportional-symbol static (Qwen3.5-9B, 2026-11-13): the copy ladder spent the headline first and printed the
  // beat's third form, "La puissance tient dans peu de sites": the plate no longer said what the takeaway claims.
  it("should drop a shorter title form that drops the takeaway's claim", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-short-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Un centième des sites porte plus d’un tiers de la puissance bas-carbone d’Europe"\n---\n`,
    );
    const b = {
      title: [
        "Un centième des sites porte plus d’un tiers de la puissance bas-carbone d’Europe",
        "Un centième des sites, plus d’un tiers de la puissance",
        "La puissance tient dans peu de sites",
      ],
    };
    expect(noteOf(() => applyStoryboard(b, dir))).toMatch(
      /title: its form 3, "La puissance tient dans peu de sites", drops the takeaway's claim/,
    );
    expect(b.title).toEqual([
      "Un centième des sites porte plus d’un tiers de la puissance bas-carbone d’Europe",
      "Un centième des sites, plus d’un tiers de la puissance",
    ]);
  });

  it("should drop a shorter title form that drops a number of the takeaway", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-short-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Lisboa carries 214 of the 394 million trips"\n---\n`,
    );
    const b = {
      title: [
        "Lisboa carries 214 of the 394 million trips",
        "Lisboa carries most million trips",
      ],
    };
    expect(noteOf(() => applyStoryboard(b, dir))).toMatch(
      /form 2.*drops the takeaway's claim \(214, 394\)/,
    );
    expect(b.title).toEqual(["Lisboa carries 214 of the 394 million trips"]);
  });

  // gx-dot-density web (Qwen3.5-9B, mvq61): the takeaway's "8 900", a French thousands group, was read as 8 and 900,
  // and a short form that wrote it whole, or as 8900, was refused for leaving out "8, 900".
  for (const written of ["8 900", "8\u00a0900", "8\u202f900", "8900"])
    it(`should read a thousands group written as ${JSON.stringify(written)} as one number`, () => {
      const root = mkdtempSync(join(tmpdir(), "splash-short-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(root, "STORYBOARD.md"),
        `---\nlanguage: fr\ntakeaway: "72 réacteurs sur 8 900 centrales bas-carbone — et un tiers de la puissance"\n---\n`,
      );
      const b = {
        title: [
          "72 réacteurs sur 8 900 centrales bas-carbone — et un tiers de la puissance",
          `72 réacteurs sur ${written} centrales, un tiers de la puissance`,
        ],
      };
      expect(() => applyStoryboard(b, dir)).not.toThrow();
    });

  it("should still name a thousands group a shorter form left out as one number", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-short-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nlanguage: fr\ntakeaway: "72 réacteurs sur 8 900 centrales bas-carbone — et un tiers de la puissance"\n---\n`,
    );
    const b = {
      title: [
        "72 réacteurs sur 8 900 centrales bas-carbone — et un tiers de la puissance",
        "72 sites nucléaires, un tiers de la puissance",
      ],
    };
    expect(noteOf(() => applyStoryboard(b, dir))).toMatch(
      /drops the takeaway's claim \(72, 8 900\): it leaves out 8 900,/,
    );
    expect(b.title).toHaveLength(1);
  });

  // gx-marimekko scrolly (12B, 2026-11-15): the refusal listed all eight key words as if each were required and never
  // said the form had only lost "99.5"; the 12B grew its short form back to the full takeaway, and the phone header
  // then took 31 % of the frame.
  it("should name the number a shorter form lost and how many key words it needs", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-short-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Coal is 12 % of these six countries' electricity, and almost all of it — 99.5 % — is generated in Germany and Poland."\n---\n`,
    );
    const b = {
      title: [
        "Coal is 12 % of these six countries' electricity, and almost all of it — 99.5 % — is generated in Germany and Poland.",
        "Coal: 12 % of the six, nearly all of it in Germany and Poland",
      ],
    };
    expect(noteOf(() => applyStoryboard(b, dir))).toMatch(
      /it leaves out 99\.5.*at least 3 of/,
    );
  });

  // sealed2-wp-half-seats scrolly (12B, 2026-11-25): "Six countries had women in at least half the seats in 2025" was
  // dropped for keeping 5 of 7 key words, the six country names the takeaway lists and "their", "with" among them, and
  // the plate printed the whole 32-word takeaway as its title. The listed rows are one set; a count states it.
  const listed = (form: string) => {
    const root = mkdtempSync(join(tmpdir(), "splash-short-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    const takeaway = "Six places had women in at least half the seats of their parliament in 2025, four of them in the south: Alba, Brava, Corla and Delta, with Esto and the Fara Islands.";
    writeFileSync(join(root, "STORYBOARD.md"), `---\ntakeaway: "${takeaway}"\n---\n`);
    writeFileSync(join(dir, "data.json"), JSON.stringify({ columns: [{ name: "place" }, { name: "share" }], rows: [["Alba", 64], ["Brava", 56], ["Corla", 55], ["Delta", 51], ["Esto", 50], ["Fara Islands", 50], ["Gora", 49]] }));
    const b = { title: [takeaway, form] };
    const note = noteOf(() => applyStoryboard(b, dir));
    return { title: b.title, note };
  };

  it("should keep a shorter form that counts the rows the takeaway lists", () => {
    expect(listed("Six places had women in at least half the seats in 2025").title).toContain("Six places had women in at least half the seats in 2025");
  });

  it("should let the count stand for the listed rows", () => {
    expect(listed("Six places reached half the seats in 2025").title).toContain("Six places reached half the seats in 2025");
  });

  it("should still drop a form that neither counts nor names the listed rows", () => {
    expect(listed("Places reached half the seats in 2025").title).toHaveLength(1);
  });

  it("should not ask for function words", () => {
    expect(listed("Places reached half the seats in 2025").note).not.toMatch(/\b(their|with)\b,/);
  });

  // gx-bullet web (Qwen3.5-9B, 2026-11-13): the credit line ended "· as of 2025-06-26" on a French plate.
  it("should date the credit in the story's language", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-asof-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nlanguage: fr\ncredit: "Ember"\neffectiveDate: 2025-06-26\n---\n`,
    );
    const b: Record<string, unknown> = { source: "x" };
    applyStoryboard(b, dir);
    expect(b.source).toBe("Ember · données au 26/06/2025");
  });

  // gx-bullet video (Qwen3.5-9B, 2026-11-13): the beat gave two source forms for the one-line credit; the credit
  // replaced them with ONE dated string too long for the line, and every render refused.
  it("should keep the credit as forms, dated first, when the beat gives forms", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-forms-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nlanguage: fr\ncredit: "Ember"\neffectiveDate: 2025-06-26\n---\n`,
    );
    const b: Record<string, unknown> = {
      source: ["a long form of the source", "a shorter form"],
    };
    applyStoryboard(b, dir);
    expect(b.source).toEqual(["Ember · données au 26/06/2025", "Ember"]);
  });

  // sealed6-ca-interprovincial-flow, rendered by hand (2026-12-09): the credit already carried its year, so no dated
  // form was made, and the beat's shorter forms were dropped for the one credit too long for a video's line.
  it("should keep the beat's shorter forms when the credit already carries its date", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-forms-dated-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nlanguage: en\ncredit: "Statistics Canada, Table 17-10-0045-01, interprovincial migrants (2026)."\neffectiveDate: 2026\n---\n`,
    );
    const b: Record<string, unknown> = { source: ["Statistics Canada, Table 17-10-0045-01", "Statistics Canada"] };
    applyStoryboard(b, dir);
    expect(b.source).toEqual([
      "Statistics Canada, Table 17-10-0045-01, interprovincial migrants (2026).",
      "Statistics Canada, Table 17-10-0045-01",
      "Statistics Canada",
    ]);
  });

  // gx-bullet video (Qwen3.5-9B, 2026-11-13): the journalist's credit was too long for the line with its date, the
  // beat's own shorter forms were dropped, and the plate printed the credit undated; the refusal's advice (add a
  // shorter form to source) could never take effect.
  // gx-bullet video (Qwen3.5-9B, 2026-11-13): the axis read "part du bas-carbone dans l'électricité" with a typewriter
  // apostrophe; the plate's own words print the typographic one, and a data cell keeps its spelling for the join.
  // gx-bullet scrolly (Qwen3.5-9B, 2026-11-13) and stress-p (E4B, nine refusals in a row, 2026-11-12): the refusal
  // said "the standfirst's first form" where the kit's field is limits; Qwen wrote a standfirst field the kit never reads.
  // 71 worked examples' limits are their own reading note, written before this rule; Qwen3.5-9B copied the note, was
  // refused, then moved it to a longer "shorter form" that never showed on desktop (gx-lollipop scrolly, 2026-11-17).
  // The journalist's words are known: the first form now opens with them and keeps the beat's own note after.
  describe("a first form that leaves out the journalist's limits", () => {
    const at = () => {
      const root = mkdtempSync(join(tmpdir(), "splash-limits-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(root, "STORYBOARD.md"),
        `---\nlimits: "Six pays seulement, 2015 et 2024."\n---\n`,
      );
      return dir;
    };
    const applied = (limits: unknown) => {
      const beat = { limits };
      applyStoryboard(beat, at());
      return beat.limits;
    };
    it("should open the form with the journalist's words and keep the beat's own after them", () => {
      expect(applied("Rangés par niveau, les six retrouvent leur ordre.")).toBe(
        "Six pays seulement, 2015 et 2024. Rangés par niveau, les six retrouvent leur ordre.",
      );
    });
    it("should offer the limits alone, then the shorter forms that follow", () => {
      expect(
        applied([
          "Rangés par niveau, les six retrouvent leur ordre.",
          "Rangés par niveau.",
        ]),
      ).toEqual([
        "Six pays seulement, 2015 et 2024. Rangés par niveau, les six retrouvent leur ordre.",
        "Six pays seulement, 2015 et 2024.",
        "Rangés par niveau.",
      ]);
    });
    // sealed2 (2026-11-24): a STORYBOARD limit written without a closing period ran into the beat's next sentence.
    it("should close the journalist's words with a period before the beat's own sentence", () => {
      const root = mkdtempSync(join(tmpdir(), "splash-limits-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(root, "STORYBOARD.md"), `---\nlimits: "Six pays seulement, 2015 et 2024"\n---\n`);
      const beat = { limits: "Rangés par niveau, les six retrouvent leur ordre." };
      applyStoryboard(beat, dir);
      expect(beat.limits).toBe("Six pays seulement, 2015 et 2024. Rangés par niveau, les six retrouvent leur ordre.");
    });
    it("should leave a first form that already carries them", () => {
      expect(
        applied("Six pays seulement, 2015 et 2024 : rangés par niveau."),
      ).toBe("Six pays seulement, 2015 et 2024 : rangés par niveau.");
    });
    // gx-flow-map web (Qwen3.5-9B, 2026-11-19): the beat's first sentence said what the journalist's says, in other
    // words, and the plate printed both: « …sa largeur est le nombre de personnes. Une bande par pays d'accueil, sa
    // LARGEUR proportionnelle à la mesure choisie. »
    it("should drop the beat's sentence that restates the journalist's", () => {
      const root = mkdtempSync(join(tmpdir(), "splash-limits-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(root, "STORYBOARD.md"),
        `---\nlimits: "Un ruban par pays d’accueil, partant d’un même nœud posé sur l’Ukraine : sa largeur est le nombre de personnes."\n---\n`,
      );
      const beat = {
        limits:
          "Une bande par pays d'accueil, sa LARGEUR proportionnelle à la mesure choisie. La courbe est schématique et n'est pas un itinéraire : ce qui est exact, c'est la largeur, les deux extrémités et la direction du départ.",
      };
      applyStoryboard(beat, dir);
      expect(beat.limits).toBe(
        "Un ruban par pays d’accueil, partant d’un même nœud posé sur l’Ukraine : sa largeur est le nombre de personnes. La courbe est schématique et n’est pas un itinéraire : ce qui est exact, c’est la largeur, les deux extrémités et la direction du départ.",
      );
    });
  });

  // gx-choropleth static (12B and Qwen3.5-9B, 2026-11-14): "Albanie, 100.0 % : la seule hors du nord-ouest" printed an
  // English decimal point on a French plate.
  describe("decimal mark", () => {
    const beatIn = (language: string) => {
      const root = mkdtempSync(join(tmpdir(), "splash-decimal-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(root, "STORYBOARD.md"),
        `---\nlanguage: ${language}\n---\n`,
      );
      writeFileSync(
        join(dir, "data.json"),
        JSON.stringify({ columns: [{ name: "v" }], rows: [["2.5"]] }),
      );
      return dir;
    };
    it("should print a French plate's decimals with a comma", () => {
      const b: Record<string, unknown> = {
        gestures: [{ note: "Albanie, 100.0 % : la seule" }],
        alt: "Suède 98.8 %.",
      };
      applyStoryboard(b, beatIn("fr"));
      expect([(b.gestures as any)[0].note, b.alt]).toEqual([
        "Albanie, 100,0 % : la seule",
        "Suède 98,8 %.",
      ]);
    });
    it("should leave an English plate's decimals, a version and a data cell alone", () => {
      const fr: Record<string, unknown> = {
        label: "2.5",
        limits: "v1.2.3, 14.11.2026",
      };
      applyStoryboard(fr, beatIn("fr"));
      const en: Record<string, unknown> = { alt: "Sweden 98.8 %." };
      applyStoryboard(en, beatIn("en"));
      expect([fr.label, fr.limits, en.alt]).toEqual([
        "2.5",
        "v1.2.3, 14.11.2026",
        "Sweden 98.8 %.",
      ]);
    });
  });

  // gx-flow-map video (Qwen3.5-9B, mvq73): share() returned "Allemagne + Pologne: 49,1%" — the kit's example carried
  // the no-break spaces, the model dropped them, and a function's words were never normalised as a field's were.
  describe("French spacing", () => {
    const beatIn = (language: string) => {
      const root = mkdtempSync(join(tmpdir(), "splash-fr-space-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(root, "STORYBOARD.md"),
        `---\nlanguage: ${language}\n---\n`,
      );
      return dir;
    };
    it("should put a no-break space before a colon and a percent that have none", () => {
      const b: Record<string, unknown> = { alt: "Allemagne + Pologne: 49,1%" };
      applyStoryboard(b, beatIn("fr"));
      expect(b.alt).toBe("Allemagne + Pologne\u00A0: 49,1\u00A0%");
    });
    it("should normalise the words a beat's function returns", () => {
      const b: Record<string, unknown> = {
        share: (s: number) => `Allemagne + Pologne: ${s}%`,
      };
      applyStoryboard(b, beatIn("fr"));
      expect((b.share as (s: number) => string)(49.1)).toBe(
        "Allemagne + Pologne\u00A0: 49,1\u00A0%",
      );
    });
    it("should leave a time, a link and an English plate alone", () => {
      const fr: Record<string, unknown> = {
        limits: "à 12:30, voir https://x.org",
      };
      applyStoryboard(fr, beatIn("fr"));
      const en: Record<string, unknown> = { alt: "Germany + Poland: 49.1%" };
      applyStoryboard(en, beatIn("en"));
      expect([fr.limits, en.alt]).toEqual([
        "à 12:30, voir https://x.org",
        "Germany + Poland: 49.1%",
      ]);
    });
  });

  describe("apostrophes", () => {
    const beatIn = () => {
      const root = mkdtempSync(join(tmpdir(), "splash-apos-"));
      const dir = join(root, "beats", "1");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: fr\n---\n`);
      writeFileSync(
        join(dir, "data.json"),
        JSON.stringify({
          columns: [{ name: "pays" }],
          rows: [["Côte d'Ivoire"]],
        }),
      );
      return dir;
    };
    it("should print the plate's own words with the typographic apostrophe", () => {
      const b: Record<string, unknown> = {
        axisName: "part dans l'électricité",
        gestures: [{ note: "l'écart" }],
      };
      applyStoryboard(b, beatIn());
      expect([b.axisName, (b.gestures as { note: string }[])[0].note]).toEqual([
        "part dans l’électricité",
        "l’écart",
      ]);
    });
    it("should leave a data cell's spelling alone", () => {
      const b: Record<string, unknown> = { accent: "Côte d'Ivoire" };
      applyStoryboard(b, beatIn());
      expect(b.accent).toBe("Côte d'Ivoire");
    });
  });

  it("should keep the beat's own shorter forms, dated, before the undated credit", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-forms-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nlanguage: fr\ncredit: "Ember, Energy Institute"\neffectiveDate: 2025-06-26\n---\n`,
    );
    const b: Record<string, unknown> = {
      source: ["Ember, Energy Institute", "Ember"],
    };
    applyStoryboard(b, dir);
    expect(b.source).toEqual([
      "Ember, Energy Institute · données au 26/06/2025",
      "Ember · données au 26/06/2025",
      "Ember, Energy Institute",
      "Ember",
    ]);
  });

  it("should carry the basemap attribution on every source form", () => {
    const root = mkdtempSync(join(tmpdir(), "splash-forms-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\nlanguage: fr\ncredit: "Ember"\neffectiveDate: 2025-06-26\n---\n`,
    );
    const b: Record<string, unknown> = {
      source: ["a long form of the source", "a shorter form"],
    };
    applyStoryboard(b, dir, { basemap: "©MapTiler" });
    expect(b.source).toEqual([
      "Ember · données au 26/06/2025 · ©MapTiler",
      "Ember · ©MapTiler",
    ]);
  });

  // stress-p (E4B, 2026-11-12): French gesture notes on an English plate; only the title's shorter forms were held.
  const english = () => {
    const root = mkdtempSync(join(tmpdir(), "splash-lang-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, "STORYBOARD.md"), `---\nlanguage: en\n---\n`);
    return dir;
  };

  it("should refuse a gesture note written in another language than the story's, naming where it is", () => {
    const beat = {
      eyebrow: "Urban transport",
      gestures: [
        { do: "compare", note: "Plus de deux fois les 96 millions pour Porto" },
      ],
    };
    expect(() => applyStoryboard(beat, english())).toThrow(
      /gestures\[0\]\.note.*"Plus de deux fois.*\(en\)/,
    );
  });

  it("should accept a row name copied from the data, whatever its language", () => {
    const dir = english();
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [{ name: "country" }, { name: "v" }],
        rows: [["Saint-Vincent-et-les-Grenadines et les autres", 1]],
      }),
    );
    const beat = {
      gestures: [
        {
          do: "highlight",
          mark: "Saint-Vincent-et-les-Grenadines et les autres",
        },
      ],
    };
    expect(() => applyStoryboard(beat, dir)).not.toThrow();
  });

  it("should refuse a short note whose only function word is another language's", () => {
    const beat = {
      gestures: [
        { do: "compare", note: "214 contra 96" },
        { do: "bracket", note: "de 394" },
      ],
    };
    expect(() => applyStoryboard(beat, english())).toThrow(
      /gestures\[0\]\.note is "214 contra 96".*gestures\[1\]\.note is "de 394"/,
    );
  });

  it("should accept a short note that names a place with a particle", () => {
    const beat = { gestures: [{ do: "compare", note: "Rio de Janeiro: 96" }] };
    expect(() => applyStoryboard(beat, english())).not.toThrow();
  });

  it("should accept a short note in the story's language", () => {
    const beat = {
      gestures: [
        { do: "compare", note: "214 against 96" },
        { do: "bracket", note: "of 394" },
      ],
    };
    expect(() => applyStoryboard(beat, english())).not.toThrow();
  });

  it("should accept a note in the story's language that names a foreign place", () => {
    const beat = {
      eyebrow: "Urban transport",
      gestures: [
        { do: "compare", note: "More than twice Rio de Janeiro's trips" },
      ],
    };
    expect(() => applyStoryboard(beat, english())).not.toThrow();
  });
});

describe("applyStoryboard on the title's shorter forms", () => {
  const TAKEAWAY =
    "All 16 countries cleaned up their own electricity, yet France lost 11.8 points";
  const storyIn = (language: string) => {
    const story = mkdtempSync(join(tmpdir(), "splash-language-"));
    const dir = join(story, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(story, "STORYBOARD.md"),
      `---\ntakeaway: "${TAKEAWAY}"\nlanguage: ${language}\n---\n`,
    );
    return dir;
  };

  it("should refuse a shorter form written in another language than the storyboard's", () => {
    const b = {
      title: [TAKEAWAY, "Tous plus propres chez eux, plus légers en Europe"],
    };
    expect(() => applyStoryboard(b, storyIn("en"))).toThrow(
      /title's shorter forms must be in the storyboard's language \(en\)/,
    );
  });

  // sealed6-pl-exports-partners (qwen3.5-9b, 2026-12-10): the kit's English short form stayed in limits[1] of a Polish
  // beat, refused three times. A shorter standfirst form is a fallback for room: one in another language goes.
  it("should drop a shorter standfirst form written in another language", () => {
    const b = {
      title: [TAKEAWAY],
      limits: [
        "Sixteen countries only, 2015 to 2024.",
        "As viagens de transporte são mais do que em 2024.",
      ],
    };
    applyStoryboard(b, storyIn("en"));
    expect(b.limits).toEqual(["Sixteen countries only, 2015 to 2024."]);
  });

  it("should still refuse a first standfirst form written in another language", () => {
    const b = {
      title: [TAKEAWAY],
      limits: ["Sixteen countries only.", "Fine."],
      unit: "As viagens de transporte são mais do que em 2024.",
    };
    expect(() => applyStoryboard(b, storyIn("en"))).toThrow(/unit is "As viagens/);
  });

  // gx-waterfall video, Gemma 12B (2026-11-23): a note that copies the credit ("Source : Ember, Energy Institute —
  // Statistical Review of World Energy (2025)…") is names and a title, not words to translate; the student could not.
  it("should not refuse a string that is the beat's own credit", () => {
    const credit = "Source : Ember, Energy Institute — Statistical Review of World Energy (2025), via Our World in Data";
    const b = {
      title: [TAKEAWAY],
      source: credit,
      gestures: [{ do: "pull-back", note: credit }],
    };
    expect(() => applyStoryboard(b, storyIn("fr"))).not.toThrow(/storyboard's language/);
  });

  // sealed5-cc-latam-map rerun (Gemma 12B, 2026-11-30): the kit's French reading lines, copied from beat.example.mjs
  // ("Reading: la couleur est une classe."), refused 3x; the student translated the label and never the sentence.
  it("should write the kit's class reading in the story's language", () => {
    const b = {
      title: [TAKEAWAY],
      reading: [
        "Reading: la couleur est une classe, pas un nombre ; ses bornes sont imprimées dans la légende.",
        "Lecture : la couleur est une classe.",
      ],
    };
    applyStoryboard(b, storyIn("en"));
    expect(b.reading).toEqual([
      "Reading: the colour is a class, not a number; its limits are printed in the legend.",
      "Reading: the colour is a class.",
    ]);
  });

  it("should not refuse the storyboard's credit behind a label, as the student wrote it", () => {
    const credit = "Ember, Energy Institute — Statistical Review of World Energy (2025), via Our World in Data";
    const story = mkdtempSync(join(tmpdir(), "splash-language-"));
    const dir = join(story, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(story, "STORYBOARD.md"), `---\ntakeaway: "${TAKEAWAY}"\nlanguage: fr\ncredit: "${credit}"\n---\n`);
    const b = { title: [TAKEAWAY], source: `Source : ${credit}`, gestures: [{ do: "pull-back", note: `Source : ${credit}` }] };
    expect(() => applyStoryboard(b, dir)).not.toThrow(/storyboard's language/);
  });

  it("should name every foreign string of the plate in one refusal, not one per render", () => {
    const b = {
      title: [
        TAKEAWAY,
        "Lisboa em 2025: mais de duas vezes Porto e um quarto das viagens",
      ],
      limits: [
        "Sixteen countries only, 2015 to 2024.",
        "As viagens de transporte são mais do que em 2024.",
      ],
      eyebrow: "Transporte urbano em Portugal e as suas redes",
    };
    // limits[1], a shorter standfirst form, is dropped rather than refused.
    expect(() => applyStoryboard(b, storyIn("en"))).toThrow(/title\[1\].*eyebrow/s);
  });

  // sealed2-fr-europe-lowest seat check (2026-11-25): "children per woman · one circle per country" scored two Italian
  // function words ("per" twice) and was refused on an English plate. "per" and "plus" are English words too.
  it("should not take an English note for Italian because it says per twice", () => {
    const b = { title: [TAKEAWAY], dotIs: "children per woman · one circle per country" };
    expect(() => applyStoryboard(b, storyIn("en"))).not.toThrow(/storyboard's language/);
  });

  it("should not take an English note for French because it says plus", () => {
    const b = { title: [TAKEAWAY], limits: ["Sixteen countries plus Norway, the share per household"] };
    expect(() => applyStoryboard(b, storyIn("en"))).not.toThrow(/storyboard's language/);
  });

  it("should still refuse an Italian note on an English plate", () => {
    const b = { title: [TAKEAWAY], dotIs: "un cerchio per paese, con il tasso che sale" };
    expect(() => applyStoryboard(b, storyIn("en"))).toThrow(/dotIs is "un cerchio/);
  });

  it("should accept shorter forms in the storyboard's language", () => {
    const b = {
      title: [TAKEAWAY, "All 16 cleaner at home, France lost 11.8 points"],
    };
    expect(() => applyStoryboard(b, storyIn("en"))).not.toThrow();
  });

  it("should accept French shorter forms under a French storyboard", () => {
    const b = {
      title: ["Les seize ont tous progressé", "Les seize ont progressé"],
    };
    const dir = storyIn("fr");
    writeFileSync(
      join(dir, "..", "..", "STORYBOARD.md"),
      `---\ntakeaway: "Les seize ont tous progressé"\nlanguage: fr\n---\n`,
    );
    expect(() => applyStoryboard(b, dir)).not.toThrow();
  });
});

describe("assertLegibleLabels", () => {
  it("should refuse labels printed to the last tonne, asking for a readable unit", () => {
    const format = (v: number) => `${v.toLocaleString("en-US")} t`;
    expect(() =>
      assertLegibleLabels(
        [12_289_037_000, 4_904_120_000, 3_193_478_100],
        format,
      ),
    ).toThrow(/billions .*unit/);
  });

  it("should accept a population printed in full", () => {
    const format = (v: number) => v.toLocaleString("en-US");
    expect(() =>
      assertLegibleLabels([4_465_340, 4_312_005, 3_901_220], format),
    ).not.toThrow();
  });
});

describe("assertTicksSayTheirValue", () => {
  it("should refuse a tick that prints a tenth of its value", () => {
    const tens = (v: number) => `${Math.round(v / 10000)}k`;
    expect(() => assertTicksSayTheirValue([0, 350_000], tens)).toThrow(
      /tickFormat.*350000.*"35k"/,
    );
  });

  it("should accept ticks in thousands, rounded or with a decimal comma", () => {
    const thousands = (v: number) => `${String(v / 1000).replace(".", ",")}k`;
    expect(() =>
      assertTicksSayTheirValue([0, 17_500, 175_000, 350_000], thousands),
    ).not.toThrow();
  });

  it("should accept millions, grouped figures, years and shares", () => {
    const f = (v: number) =>
      v >= 1e6
        ? `${v / 1e6} M`
        : v === 1990
          ? "1990"
          : v === 0.25
            ? "25 %"
            : "350\u202f000";
    expect(() =>
      assertTicksSayTheirValue([2e6, 1990, 0.25, 350_000], f),
    ).not.toThrow();
  });

  it("should leave words alone", () => {
    expect(() =>
      assertTicksSayTheirValue([1, 2], (v: number) =>
        v === 1 ? "bas" : "haut",
      ),
    ).not.toThrow();
  });
});

describe("errorText", () => {
  // gx-population-pyramid web (Qwen3.5-9B, mvq101): check() read crossings[0]?.band, crossings holds band names, and
  // "the crossing is at undefined, not 60-64" came back three times with nothing saying what crossings holds.
  it("should quote the contract's definition when a field read on a list item is undefined", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "CONTRACT.md"),
      '`crossings` = the band names where the lead changes, e.g. ["60-64"]; `runs` = the stretches\n',
    );
    writeFileSync(
      join(dir, "beat.mjs"),
      'const crossings = ["60-64"];\nexport const go = () => {\n  if (crossings[0]?.band !== "60-64") throw new Error(`the crossing is at ${crossings[0]?.band}, not 60-64`);\n};\n',
    );
    let error;
    try {
      (await import(join(dir, "beat.mjs"))).go();
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /crossings\[0\]\.band is undefined.*CONTRACT\.md: `crossings` = the band names where the lead changes, e\.g\. \["60-64"\]/,
    );
  });

  // gx-bullet web (12B, 2026-11-13): beat.mjs ended "};" then a line holding one backtick; the refusal read
  // "Unterminated string literal (line 125: `)" and the 12B edited a template string elsewhere three times.
  it("should name a lone quote line as stray and say to delete it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      'export default {\n  title: "t",\n};\n`\n',
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /line 4 holds only a stray ` .*a value that works: delete line 4/,
    );
  });

  // gx-proportional-symbol web (12B, i15, 2026-11-14): the closing line read "};`," and the 12B edited check(…) above
  // it four times, then re-sent the whole file with the same tail.
  // i18 (12B, 2026-11-14): the stray line was "`," after "};" — three passes stuck on "Unterminated string literal (line 162: `,)".
  it("should name a stray quote line ending in a comma and say to delete it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      'export default {\n  title: "t",\n};\n`,\n',
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /line 4 holds only a stray ` .*a value that works: delete line 4/,
    );
  });

  it("should name a stray quote after the closing brace and give the line that works", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      'export default {\n  title: "t",\n};`,\n',
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /line 3 .*stray ` .*a value that works: line 3 reads "};" alone/,
    );
  });

  // gx-bullet scrolly (Qwen3.5-9B, 2026-11-13): format was written as a field of the beat and called by its bare name
  // inside the cards; the refusal was only "format is not defined", and the craft stopped on it.
  it("should name the bare name, its beat.mjs line, and the definition that works", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      "export default {\n  format: (v) => String(v),\n  card: () => format(1),\n};\n",
    );
    const { default: beat } = await import(join(dir, "beat.mjs"));
    let error;
    try {
      beat.card();
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /^beat\.mjs line 3: format is not defined .*a value that works: const format = .* above export default, then give the field as format,/,
    );
  });

  // gx-proportional-symbol web (Qwen3.5-9B, q8, 2026-11-13): a top-level statement ended "…centrales.`," and the next
  // read "const mercator = …"; the refusal quoted only line 144 and the model edited it six times, never line 141.
  it("should name the comma that ends the statement before a declaration", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      'const a = () =>\n  "x",\n\nconst b = 2;\nexport default { a, b };\n',
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /line 2 ends with "," .*a value that works: end line 2 with ";"/,
    );
  });

  // gx-population-pyramid web (12B, 2026-11-18): `de plus}`}` closed a nested template with a stray "}" inside its
  // text, so the parse broke three lines later at the next backtick; the refusal quoted only that line and the 12B
  // spent 40 turns on lines 34–35, never on line 31.
  it("should name the stray brace that closes a nested template early", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      'const fr = (v) => String(v);\nexport default {\n  detail: (b) =>\n    `${b.gap === 0 ? "parité" : `${fr(b.gap)} de plus}`},\n  name: "x",\n  pill: (f) => `les ${f.name}`,\n};\n',
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /line 4 .*"de plus}`}" .*a value that works: .*"de plus`}`"/,
    );
  });

  // gx-proportional-symbol web (12B, 2026-11-13): beat.mjs held a first draft (lines 1–122, no export default) and a
  // second whole beat from line 123; the refusal listed "has already been declared" names and the 12B looped.
  it("should name a second copy of the beat and the lines to delete", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    const head = 'import { join } from "node:path";\n';
    writeFileSync(
      join(dir, "beat.mjs"),
      `${head}const a = 1;\n\n${head}const a = 2;\nexport default { a, join };\n`,
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /two copies.*line 4.*a value that works: delete lines 1–3/,
    );
  });

  // gx-proportional-symbol web (Qwen3.5-9B, 2026-11-13): `San Marino: "Saint-Marin"` in a names object; the refusal
  // read 'Expected "}" but found "Marino"' and the model escaped every accent instead, three times, until it stopped.
  it("should name an unquoted key with a space and give it quoted", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-ref-"));
    writeFileSync(
      join(dir, "beat.mjs"),
      'const NAMES = {\n  Russia: "Russie", San Marino: "Saint-Marin", Serbia: "Serbie",\n};\nexport default { NAMES };\n',
    );
    let error;
    try {
      await import(join(dir, "beat.mjs"));
    } catch (e) {
      error = e;
    }
    expect(errorText(error)).toMatch(
      /^[^—]*— San Marino: .* a key with a space.*a value that works: "San Marino":/,
    );
  });

  // gx-bullet video (Qwen3.5-9B, 2026-11-13): three renders refused "no form wraps into 1 lines of 1715.686274509804px
  // in Open Sans 30px", naming neither the field nor a length that fits.
  it("should name source and a length that fits when no credit form fits the video's line", () => {
    expect(
      errorText(
        new Error(
          "no form wraps into 1 lines of 1715.686274509804px in Open Sans 30px",
        ),
      ),
    ).toMatch(/^source: .*1 line of 1716px.*about 103 characters/);
  });

  it("should spell out each error of a failed build with its line", async () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-build-"));
    writeFileSync(
      join(dir, "bad.mjs"),
      "const a = 1;\nconst a = 2;\nexport default {};\n",
    );
    const error = await import(join(dir, "bad.mjs")).catch((e) => e);
    expect(errorText(error)).toMatch(
      /"a" has already been declared \(line 2: const a = 2;\)/,
    );
  });
});

describe("assertHeadlineNumbersDrawn with signed values", () => {
  it("should read a loss stated without its sign against a negative drawn value", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Beta lost 12 while Alpha gained 20",
        [20, -12],
      ),
    ).not.toThrow();
  });
});

describe("assertHeadlineNumbersDrawn on negative values", () => {
  it("should refuse a title stating losses the negative drawn values do not hold", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("Beta fell 40 and Gamma fell 50", [-12, -30]),
    ).toThrow(/the title states/);
  });
});

describe("assertNoAggregates", () => {
  const story = () => {
    const dir = mkdtempSync(join(tmpdir(), "splash-agg-"));
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "Entity", type: "text" },
          { name: "Code", type: "text" },
          { name: "co2", type: "number" },
        ],
        rows: [
          ["China", "CHN", 12.29],
          ["Russia", "RUS", 1.78],
          ["Africa (GCP)", "", 1.5],
          ["World", "OWID_WRL", 38],
          ["Japan", "JPN", 0.96],
          ["Kosovo", "OWID_KOS", 0.008],
        ],
      }),
    );
    return dir;
  };

  it("should refuse a drawn row that is an aggregate, naming it and the code column", () => {
    expect(() =>
      assertNoAggregates(["China", "Africa (GCP)", "Japan"], story()),
    ).toThrow(/Africa \(GCP\).*aggregate.*Code/);
  });

  it("should accept rows that all carry a country code", () => {
    expect(() =>
      assertNoAggregates(["China", "Russia", "Japan"], story()),
    ).not.toThrow();
  });

  it("should accept Kosovo, which OWID codes OWID_KOS for want of an ISO code", () => {
    expect(() =>
      assertNoAggregates(["China", "Kosovo"], story()),
    ).not.toThrow();
  });
});

describe("assertNoAggregates when the storyboard names the aggregate", () => {
  const story = () => {
    const root = mkdtempSync(join(tmpdir(), "splash-agg-named-"));
    const dir = join(root, "beats", "1");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      `---\ntakeaway: "Africa accounts for about two-thirds of the world's recorded wildfires, and the World count has fallen."\n---\n`,
    );
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "entity", type: "text" },
          { name: "code", type: "text" },
          { name: "events", type: "number" },
        ],
        rows: [
          ["Angola", "AGO", 9],
          ["Chad", "TCD", 4],
          ["Peru", "PER", 2],
          ["Mali", "MLI", 1],
          ["Laos", "LAO", 3],
          ["Chile", "CHL", 2],
          ["Africa", "OWID_AFR", 13],
          ["Asia", "OWID_ASI", 3],
          ["World", "", 20],
        ],
      }),
    );
    return dir;
  };

  it("should accept the aggregates the takeaway names (Africa, World)", () => {
    expect(() =>
      assertNoAggregates(["Africa", "World"], story()),
    ).not.toThrow();
  });

  it("should still refuse an aggregate the storyboard does not name", () => {
    expect(() =>
      assertNoAggregates(["Angola", "Chad", "Asia"], story()),
    ).toThrow(/"Asia" is an aggregate/);
  });

  it("should accept a plate drawn only from aggregates (every continent stacked), which mixes no country among them", () => {
    expect(() => assertNoAggregates(["Africa", "Asia"], story())).not.toThrow();
  });

  it("should name, in the refusal, the aggregates the storyboard does name, to take as data.json holds them", () => {
    expect(() => assertNoAggregates(["Peru", "Asia"], story())).toThrow(
      /storyboard names \("Africa", "World"\) as data.json holds them/,
    );
  });
});

describe("importBeat", () => {
  const beatWith = (source: string) => {
    const dir = join(
      beat,
      "..",
      `import-${Math.random().toString(36).slice(2)}`,
    );
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "city", type: "text" },
          { name: "trips", type: "number" },
        ],
        rows: [
          ["Lisboa", 214],
          ["Porto", 96],
        ],
      }),
    );
    writeFileSync(join(dir, "beat.mjs"), source);
    return dir;
  };

  it("should refuse a beat that types its rows instead of reading data.json", async () => {
    const dir = beatWith(
      `export default { rows: [{ name: "Lisboa", value: 214 }] };`,
    );
    await expect(importBeat(dir)).rejects.toThrow(
      /types its rows instead of reading data\.json/,
    );
  });

  it("should answer a beat that misreads data.json with its real columns and a first row", async () => {
    const dir = beatWith(
      `import { readFileSync } from "node:fs"; import { join } from "node:path";\nconst data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));\nexport default { lisboa: data.find((r) => r.name === "Lisboa").value };`,
    );
    await expect(importBeat(dir)).rejects.toThrow(
      /columns are "city", "trips" .*\["Lisboa",214\].*col\("city"\).*col\("trips"\)/,
    );
  });

  // The CONTRACT.md files teach `readTable(import.meta.dirname)` from the kit's series.mjs, which reads data.json
  // itself; the beat's own text never names the file (gx-small-multiples web, refused on replay 2026-11-19).
  it("should return the beat when a module beside it reads data.json for it", async () => {
    const dir = beatWith(
      `import { readTable } from "./reader.mjs";\nconst data = readTable(import.meta.dirname);\nexport default { first: data.rows[0][0] };`,
    );
    writeFileSync(
      join(dir, "reader.mjs"),
      `import { readFileSync } from "node:fs"; import { join } from "node:path";\nexport function readTable(dir) { return JSON.parse(readFileSync(join(dir, "data.json"), "utf8")); }`,
    );
    expect((await importBeat(dir)).first).toBe("Lisboa");
  });

  it("should still refuse a typed beat that imports a module which never reads data.json", async () => {
    const dir = beatWith(
      `import { fr } from "./words.mjs";\nexport default { rows: [{ name: fr("Lisboa"), value: 214 }] };`,
    );
    writeFileSync(join(dir, "words.mjs"), `export const fr = (s) => s;`);
    await expect(importBeat(dir)).rejects.toThrow(/types its rows instead of reading data\.json/);
  });

  it("should return the beat when it reads data.json", async () => {
    const dir = beatWith(
      `import { readFileSync } from "node:fs"; import { join } from "node:path";\nconst data = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));\nexport default { rows: data.rows.map((r) => ({ name: r[0], value: r[1] })) };`,
    );
    expect((await importBeat(dir)).rows[0]).toEqual({
      name: "Lisboa",
      value: 214,
    });
  });
});

describe("printable", () => {
  it("should unwrap a template written in plain quotes", () => {
    expect(
      printable({
        gestures: [
          { do: "compare", note: "more than twice Porto's ${96} million" },
        ],
      }).gestures[0].note,
    ).toBe("more than twice Porto's 96 million");
  });

  it("should coerce a number where words are expected", () => {
    expect(printable({ title: ["Lisboa", 214], source: 2025 })).toEqual({
      title: ["Lisboa", "214"],
      source: "2025",
    });
  });
});

describe("legibleFormat", () => {
  const pl = (v: number) =>
    new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 }).format(v);
  it("should add the decimals that keep close values apart, in the beat's decimal mark", () => {
    expect(
      [4.05, 4.02, 3.88, 3.85].map(legibleFormat([4.05, 4.02, 3.88, 3.85], pl)),
    ).toEqual(["4,05", "4,02", "3,88", "3,85"]);
  });

  it("should keep the beat's format when its labels already differ", () => {
    expect(legibleFormat([214, 96, 31], pl)).toBe(pl);
  });

  // Osaurus runs 36 and 38 (2026-11-11): a compact format collapsed whole counts, and the end labels printed "406220.0".
  it("should write whole counts whole, grouped, when a compact format collapses them", () => {
    const compact = (v: number) =>
      new Intl.NumberFormat("en", { notation: "compact" }).format(v);
    const counts = [406220, 406100, 406300, 68716, 68790, 68700, 67532, 67500];
    expect(legibleFormat(counts, compact)(406220)).toBe("406,220");
  });

  it("should group with a space, not a comma, when the compact format writes a decimal comma", () => {
    const compact = (v: number) =>
      new Intl.NumberFormat("fr", { notation: "compact" }).format(v);
    const shares = [
      406220.4, 406100.2, 406300.1, 68716.5, 68790.5, 68700.5, 67532.5, 67500.5,
    ];
    expect(legibleFormat(shares, compact)(406220.4)).toBe("406\u202f220,4");
  });
});

describe("assertLegibleLabels on rounded rows", () => {
  it("should refuse rows that were rounded until they tie", () => {
    expect(() => assertLegibleLabels([4, 4, 4, 4, 4, 4, 4, 4], String)).toThrow(
      /rounded before drawing/,
    );
  });

  it("should accept whole numbers that differ", () => {
    expect(() =>
      assertLegibleLabels([214, 96, 31, 28, 14, 11], String),
    ).not.toThrow();
  });
});

describe("runCheck", () => {
  it("should say an inverted check() may be the bug", () => {
    expect(() =>
      runCheck({
        check() {
          throw new Error("Mazowieckie is rank 3");
        },
      }),
    ).toThrow(/check\(\) is inverted/);
  });
});

describe("runCheck on a figure that only rounds", () => {
  it("should ask for a tolerance when both sides print the same figure", () => {
    expect(() =>
      runCheck({
        check: () => {
          throw new Error("share is 99.5%, expected 99.5%");
        },
      }),
    ).toThrow(/compare with a tolerance/);
  });

  it("should keep the inverted-condition hint otherwise", () => {
    expect(() =>
      runCheck({
        check: () => {
          throw new Error("rank 3");
        },
      }),
    ).toThrow(/check\(\) is inverted/);
  });
});

describe("assertHeadlineNumbersDrawn, strict", () => {
  const lisboa = [150, 96, 31, 28, 14, 11];

  it("should refuse a title stating a figure the drawn rows no longer give", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Lisboa alone carries 214 of the 394 million trips — more than twice Porto's 96 million.",
        lisboa,
        "bars",
      ),
    ).toThrow(/title states 214, 394/);
  });

  it("should accept a gap between two drawn values", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Lisboa leads Porto by 54 million trips",
        lisboa,
        "bars",
      ),
    ).not.toThrow();
  });

  it("should accept a round figure for the drawn values' total, whatever follows them", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "72 réacteurs sur 8 900 centrales",
        [3884, 2317, 2070, 498, 72, 51, 8, 100, 500, 7],
        "groups",
      ),
    ).not.toThrow();
  });
});

// r8 on Osaurus (2026-11-11): the inside-built-up-areas series (17 to 119) drawn under "214 ... against 36 in 2015";
// told to "read its other columns", the 12B rewrote the beat for 25 minutes.
describe("assertHeadlineNumbersDrawn, locating the stated figure", () => {
  const data = join(
    import.meta.dirname,
    "fixtures",
    "headline-locate",
    "data.json",
  );
  const title = "214 pedelec riders were killed in 2025 against 36 in 2015.";
  const inside = [17, 30, 45, 60, 80, 119];
  it("should name the column and the row that hold the stated figure", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(title, inside, "line", data),
    ).toThrow(
      /214 is data.json's column "Getoetete_Pedelecs_ab_2014" in the row where Ortschaft = "Innerhalb und außerhalb von Ortschaften", Jahr = "?2025/,
    );
  });
});

// gx-connected-scatter on Osaurus (2026-11-11): 64 TWh readings made "11.8" the gap of two of them, and a plot of
// bioenergy against other renewables passed under a title about France's share.
describe("assertHeadlineNumbersDrawn among many marks", () => {
  const twh: number[] = JSON.parse(
    readFileSync(
      join(import.meta.dirname, "fixtures/headline-pairs/scatter-twh.json"),
      "utf8",
    ),
  );
  it("should refuse a figure that is only the gap of two unrelated marks", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "France lost 11.8 points of weight in Europe's low-carbon total",
        twh,
        "points",
        "/nonexistent",
      ),
    ).toThrow(/11\.8/);
  });
  it("should still accept a change between two of a few marks", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Deaths rose by 178, from 36 to 214",
        [36, 61, 90, 214],
        "points",
        "/nonexistent",
      ),
    ).not.toThrow();
  });
});

describe("assertHeadlineNumbersDrawn on a computed figure", () => {
  it("should say a figure no cell holds is computed, and to draw the computed measure", () => {
    const dir = mkdtempSync(join(tmpdir(), "computed-"));
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({ columns: [{ name: "twh" }], rows: [[10], [40], [55]] }),
    );
    expect(() =>
      assertHeadlineNumbersDrawn(
        "France lost 11.8 points",
        [10, 40, 55],
        "points",
        join(dir, "data.json"),
      ),
    ).toThrow(/in no cell of data\.json: it is computed/);
  });
});

// gx-connected-scatter batch 3 (2026-11-12): Germany's 11.71-point move stood in for France's 11.8-point loss.
describe("assertHeadlineNumbersDrawn at the precision the title writes", () => {
  it("should refuse a figure written to one decimal that no mark rounds to", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "France lost 11.8 points",
        [17.8, 47.3, 11.0, 61.0, 11.71],
        "points",
        "/nonexistent",
      ),
    ).toThrow(/11\.8/);
  });
  it("should accept a figure written to one decimal that a mark rounds to", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "France lost 11.8 points",
        [17.8, 47.3, 11.0, 61.0, 11.76],
        "points",
        "/nonexistent",
      ),
    ).not.toThrow();
  });
});

// gx-bullet scrolly (Qwen3.5-9B, 2026-11-13): the card called format(r.lastBefore.marker, 0) and printed 14 where the
// picture shows 13,8; the refusal named 13,8 but not why 14 missed it, and the craft stopped on the same refusal 3x.
describe("figureRefusal", () => {
  it("should say the card states the same figure rounded, and the call that prints it as drawn", () => {
    expect(
      figureRefusal(
        "card 1 (cards.tracks)",
        "lastBefore.marker",
        "13,8",
        13.8,
        "en dernier, à 14 %.",
      ),
    ).toMatch(
      /it states 14, the same figure rounded otherwise — a value that works: "13,8", printed by format\(r\.lastBefore\.marker\) with no decimals argument/,
    );
  });

  it("should keep the plain refusal when the card states no near figure", () => {
    expect(
      figureRefusal(
        "card 1 (cards.tracks)",
        "lastBefore.marker",
        "13,8",
        13.8,
        "en dernier.",
      ),
    ).not.toMatch(/rounded/);
  });

  it("should not call a different figure at the same precision a rounding", () => {
    expect(
      figureRefusal(
        "card 1 (cards.tracks)",
        "lastBefore.marker",
        "13,8",
        13.8,
        "en dernier, à 13,1 %.",
      ),
    ).not.toMatch(/rounded/);
  });

  it("should read the value from the printed figure when the kit only holds the string", () => {
    expect(
      figureRefusal(
        "card 2 (cards.cut)",
        "othersSum",
        "13,8",
        undefined,
        "les autres, 14 %.",
      ),
    ).toMatch(/it states 14, the same figure rounded otherwise/);
  });
});

// gx-proportional-symbol web (12B, 2026-11-13): figure = (mw) => `${fr(mw / 1000, 0)} MW` printed France's 97,224.6 MW
// as "97 MW", and the key's 50,000 MW circle as "50 MW". The render exited 0 and the plate stated a falsehood.
describe("assertFigureMatchesValue", () => {
  const dir = () => {
    const d = mkdtempSync(join(tmpdir(), "splash-fig-"));
    writeFileSync(
      join(d, "data.json"),
      JSON.stringify({
        columns: [
          { name: "country", type: "text" },
          { name: "capacity_mw", type: "number" },
        ],
        rows: [],
      }),
    );
    return d;
  };

  it("should refuse a figure that divides by a thousand and keeps the column's unit, naming the unit that works", () => {
    expect(() =>
      assertFigureMatchesValue(
        (v) => `${Math.round(v / 1000)} MW`,
        [97224.6],
        dir(),
      ),
    ).toThrow(/figure\(97224\.6\) prints "97 MW".*a value that works: .*GW/);
  });

  it("should pass a figure that prints the value in the column's unit", () => {
    expect(() =>
      assertFigureMatchesValue(
        (v) => `${Math.round(v).toLocaleString("fr-FR")} MW`,
        [97224.6],
        dir(),
      ),
    ).not.toThrow();
  });

  it("should pass a figure that scales to the next unit and says so", () => {
    expect(() =>
      assertFigureMatchesValue(
        (v) => `${Math.round(v / 1000)} GW`,
        [97224.6],
        dir(),
      ),
    ).not.toThrow();
  });
});

// gx-cartogram web (12B, 2026-11-14): "Compté par pays, le bas-carbone européen est à 65,1 % ; compté au kilomètre
// carré, à 44,9 %" — the map's values are shares in %, so a % figure is one of its readings; 44,9 is none of them
// (data.json has no area column) and the guard skipped every % figure.
describe("assertHeadlineNumbersDrawn on a map of percentages", () => {
  const values = [97.2, 35.9, 61.4, 66.0];
  const title =
    "Compté par pays, le bas-carbone européen est à 65,1 % ; compté au kilomètre carré, à 44,9 %";
  it("should refuse a % figure no reading holds, offering the title without its clause", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        title,
        [...values, 65.1],
        "places",
        undefined,
        { percent: true },
      ),
    ).toThrow(
      /title states 44\.9.*"Compté par pays, le bas-carbone européen est à 65,1 %"/,
    );
  });
  it("should pass a % figure that is the map's mean", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Le bas-carbone européen est à 65,1 %",
        [...values, 65.1],
        "places",
        undefined,
        { percent: true },
      ),
    ).not.toThrow();
  });
  it("should leave % figures unchecked when the values are not percentages", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(title, [...values, 65.1], "places"),
    ).not.toThrow();
  });
});

describe("assertHeadlineNumbersDrawn on the marks' mean", () => {
  // Qwen3.5-9B's tile cartogram (2026-11-15): forty country shares drawn, a title stating their mean, 65,1 %.
  const shares = [0, 100, 40, 85, 62, 71, 93, 30, 55, 115].map(
    (v) => v * 0.6 + 26.1 - 26.1 * 0.6 + 0.0,
  );
  const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
  it("should accept a percentage title that states the mean of the drawn marks", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        `Compté par pays, la part est à ${mean.toFixed(1).replace(".", ",")} %`,
        shares,
        "places",
        "/nonexistent/data.json",
        { percent: true },
      ),
    ).not.toThrow();
  });
  it("should still refuse a percentage the marks neither hold nor average to", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Compté par pays, la part est à 44,9 %",
        shares,
        "places",
        "/nonexistent/data.json",
        { percent: true },
      ),
    ).toThrow(/44\.9/);
  });
});

describe("assertHeadlineNumbersDrawn on a near-miss mean", () => {
  // Qwen3.5-9B's tile cartogram (2026-11-15) summed five of six low-carbon columns: its marks averaged 65,0 under a
  // title of 65,1, and the refusal told it to compute the measure it was already computing.
  const shares = [50, 60, 70, 80, 65.04];
  it("should name the marks' average and point at the measure's columns", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        "Compté par pays, la part est à 65,1 %",
        shares,
        "places",
        "/nonexistent/data.json",
        { percent: true },
      ),
    ).toThrow(/average 65\.0\d.*columns/);
  });
});

describe("a check() that compares a computed value with the takeaway's rounded figure", () => {
  const throwing = (message: string) => ({
    check() {
      throw new Error(message);
    },
  });
  it("should pass a value that rounds to the figure", () => {
    expect(() => runCheck(throwing("the deepest distance is 681.8123168945312 km, not 682"))).not.toThrow();
  });
  it("should still refuse a value that does not round to it", () => {
    expect(() => runCheck(throwing("the deepest distance is 679.4 km, not 682"))).toThrow(/check\(\) threw/);
  });
  it("should still refuse a message with no pair of figures", () => {
    expect(() => runCheck(throwing("Germany is not the highest"))).toThrow(/check\(\) threw/);
  });
});

// sealed2-fr-europe-lowest (12B, 2026-11-24): format `${v}` printed "Ukraine 0.977" and "Malta 1.098" on the map under a
// title stating 0.98 and 1.10. The kit prints a value with the decimals the title gives it, not the raw reading.
describe("titleDecimals", () => {
  const title = "In 2023 Ukraine had the lowest fertility rate in Europe, 0.98 children per woman, followed by Malta at 1.10.";
  const values = [0.977, 1.098, 1.2, 1.803];
  it("should print a raw value with the title's decimals", () => {
    expect(titleDecimals((v: number) => `${v}`, [title], values)(1.098)).toBe("1.10");
  });
  it("should leave a value already as short as the title's figures", () => {
    expect(titleDecimals((v: number) => `${v}`, [title], values)(1.2)).toBe("1.2");
  });
  it("should keep the decimal comma of a French title", () => {
    expect(titleDecimals((v: number) => `${v} enfants`, ["L'Ukraine à 0,98 enfant par femme"], values)(0.977)).toBe("0,98 enfants");
  });
  // sealed3-ob-europe-map (Qwen3.5-9B, 2026-11-27): `${Math.round(v)} %` labelled France "13 %" under a title giving 12.5.
  it("should print a value rounded shorter than the title at the title's decimals", () => {
    const europe = "In 2024 Romania had the highest share of obese adults in Europe, 37.7 per cent, and France the lowest, 12.5 per cent.";
    expect(titleDecimals((v: number) => `${Math.round(v)} %`, [europe], [12.5, 37.7, 24.31])(12.5)).toBe("12.5 %");
  });
  it("should leave a format the title states no decimal figure of", () => {
    const f = (v: number) => `${v}`;
    expect(titleDecimals(f, ["Ukraine had the lowest rate in Europe"], values)).toBe(f);
  });
});

// AF (Qwen, sealed3 france-etats-unis, 2026-11-27): a "before and after" bar beat named every country twice, as
// "France (1980)" and "France (2024)", and the plate ranked the years mixed in one column of bars.
describe("assertOnePeriodPerName", () => {
  it("should refuse a bar plate that names one place for two years", () => {
    expect(() => assertOnePeriodPerName(["Kuwait (2024)", "France (1980)", "France (2024)"])).toThrow(/France for 1980 and 2024.*keep the rows of one year/);
  });

  it("should accept a plate that names each place once", () => {
    expect(() => assertOnePeriodPerName(["France", "United States", "Kuwait"])).not.toThrow();
  });

  it("should refuse a ranking of many places each drawn for both years", () => {
    const names = ["Kuwait", "France", "United States", "Cyprus"].flatMap((c) => [`${c} (1980)`, `${c} (2024)`]);
    expect(() => assertOnePeriodPerName(names)).toThrow(/for 1980 and 2024/);
  });

  it("should accept a before and after of the same places", () => {
    expect(() => assertOnePeriodPerName(["France (1980)", "France (2024)", "United States (1980)", "United States (2024)"])).not.toThrow();
  });

  it("should accept names that carry one year each", () => {
    expect(() => assertOnePeriodPerName(["Election 2019", "Election 2024"])).not.toThrow();
  });
});

describe("the bar kits refuse a place drawn for two years", () => {
  for (const format of ["static", "web", "video", "scrolly"])
    it(`should check the ${format} bar plate's names for two periods`, () => {
      const src = readFileSync(join(import.meta.dir, `../craft/${format}/bar-and-column.gestures/render-beat.mjs`), "utf8");
      expect(src).toMatch(/assertOnePeriodPerName\(beat\.rows\.map\(\(r\) => r\.name\)\)/);
    });
});
