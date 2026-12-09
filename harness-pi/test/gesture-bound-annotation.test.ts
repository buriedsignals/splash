// Bound annotations (plan U6, R4): a gesture's reader-facing text names the row and the words, and the kit prints the
// reading from the data in the story's number format. A typed figure the core can bind is rewritten to the placeholder;
// one it cannot is refused, naming the placeholder that would print it.
import { describe, expect, it } from "bun:test";
import {
  bindPlaceholders,
  GestureRefusal,
  strictly,
  validateGestures,
} from "../craft/_shared/gesture-core.mjs";

const SHARE = {
  rows: [
    { name: "Indonesia", value: 90 },
    { name: "Brazil", value: 75 },
    { name: "India", value: 60 },
    { name: "World", value: 55 },
  ],
  claim: {
    takeaway:
      "Indonesia reached 90% in 2024, ahead of every other country drawn.",
    subject: "Indonesia",
    unit: "%",
  },
};

const RATE = {
  rows: [
    { name: "Nevada", value: 5.6 },
    { name: "California", value: 5.4 },
    { name: "Texas", value: 4.1 },
  ],
  claim: {
    takeaway:
      "Nevada's unemployment rate of 5.6% is the highest drawn, above California's 5.4%.",
    subject: "Nevada",
    unit: "%",
  },
};

const run = (story: typeof SHARE, gestures: object[], extra: object = {}) =>
  validateGestures({
    gestures,
    rows: story.rows,
    family: "length",
    format: "static",
    claim: { ...story.claim, ...extra },
  });

const refusal = (fn: () => unknown): GestureRefusal => {
  try {
    strictly(fn);
  } catch (e) {
    if (e instanceof GestureRefusal) return e;
    throw e;
  }
  throw new Error("expected a refusal");
};

describe("bound annotations", () => {
  it("should print the marked row's name and value in the story's number format", () => {
    const out = run(SHARE, [
      { do: "highlight", mark: "Indonesia", note: "{row} reached {value}" },
    ]);
    expect(out.gestures[0].note).toBe("Indonesia reached 90%");
  });

  it("should print a named row's value with the story's decimal comma", () => {
    const out = run(
      RATE,
      [{ do: "highlight", mark: "Nevada", note: "{row} : {value:Nevada}" }],
      { language: "fr" },
    );
    expect(out.gestures[0].note).toBe("Nevada : 5,6%");
  });

  it("should refuse a typed figure no row gives, naming the placeholder and the real value", () => {
    const e = refusal(() =>
      run(SHARE, [
        { do: "highlight", mark: "Indonesia", note: "Indonesia reached 6%" },
      ]),
    );
    expect([
      e.message.includes("{value:Indonesia}"),
      e.message.includes("90"),
    ]).toEqual([true, true]);
  });

  it("should rewrite a misread figure beside a row's name to the placeholder", () => {
    const e = refusal(() =>
      run(SHARE, [
        { do: "highlight", mark: "Indonesia", note: "Indonesia reached 80%" },
      ]),
    );
    expect(e.fix).toEqual({
      set: {
        index: 0,
        field: "note",
        value: "Indonesia reached {value:Indonesia}%",
      },
    });
  });

  it("should print the misread figure's true reading once the harness applies the fix", () => {
    const out = run(SHARE, [
      { do: "highlight", mark: "Indonesia", note: "Indonesia reached 80%" },
    ]);
    expect(out.gestures[0].note).toBe("Indonesia reached 90%");
  });

  it("should pass a note with no figure untouched", () => {
    const out = run(SHARE, [
      {
        do: "highlight",
        mark: "Indonesia",
        note: "twice the regional average",
      },
    ]);
    expect(out.gestures[0].note).toBe("twice the regional average");
  });

  it("should print a signed difference at the beat's precision", () => {
    const out = run(RATE, [
      { do: "compare", marks: ["Nevada", "California"], note: "a gap of {delta:Nevada,California} points" },
    ]);
    expect(out.gestures[0].note).toMatch(/^a gap of \+0\.2 points/);
  });

  // sealed6-ca-electricity-mix (qwen3.5-9b, 2026-12-09) printed "348.5 is +263.6 larger than 84.8": a word that
  // already says the direction takes the gap's size, not a second sign.
  it("should print the size of the gap when a word after it says the direction", () => {
    const out = run(RATE, [
      { do: "compare", marks: ["Nevada", "California"], note: "{delta:Nevada,California} points above California" },
    ]);
    expect(out.gestures[0].note).toBe("0.2 points above California");
  });

  it("should print the size of the gap before larger than", () => {
    const out = run(SHARE, [
      { do: "compare", marks: ["Indonesia", "Brazil"], note: "{delta:Indonesia,Brazil} larger than Brazil" },
    ]);
    expect(out.gestures[0].note).toMatch(/^15\b/);
  });

  it("should refuse a gap whose word says the other direction", () => {
    const e = refusal(() =>
      run(SHARE, [{ do: "compare", marks: ["Indonesia", "Brazil"], note: "{delta:Brazil,Indonesia} more than Indonesia" }]),
    );
    expect(e.message).toContain("15 more than Indonesia");
  });

  it("should refuse an unknown row, listing the nearest names", () => {
    const e = refusal(() =>
      run(SHARE, [
        { do: "highlight", mark: "Indonesia", note: "{value:Indonesai}" },
      ]),
    );
    expect(e.message).toContain("Indonesia");
  });

  it("should refuse a placeholder it does not know, listing the ones it does", () => {
    const e = refusal(() =>
      run(SHARE, [
        { do: "highlight", mark: "Indonesia", note: "{share} of all" },
      ]),
    );
    expect(e.message).toContain("{delta:");
  });

  it("should fill a card as well as a note", () => {
    const out = run(SHARE, [
      {
        do: "highlight",
        mark: "Indonesia",
        note: "{value}",
        card: "{row} stands at {value}.",
      },
    ]);
    expect(out.gestures[0].card).toBe("Indonesia stands at 90%.");
  });
});

describe("a gesture contract", () => {
  it("should teach the placeholders under its gesture table", async () => {
    const { contractText } = await import("../src/craft-kit.ts");
    const { join } = await import("node:path");
    const text = await contractText(
      join(import.meta.dirname, "..", "craft", "static", "sankey.gestures"),
      "static",
    );
    expect([text.includes("{value:"), text.includes("{delta:")]).toEqual([true, true]);
  });
});

describe("kits that print the text the beat wrote", () => {
  it("should print a stack note's placeholders, not the braces", async () => {
    const { createStack, validateStack } = await import(
      "../craft/_shared/gesture-family-stack.mjs"
    );
    const stack = createStack({
      variant: "stacked-bar",
      bars: [
        { name: "Spain", parts: { wind: 2, solar: 3 } },
        { name: "France", parts: { wind: 1, solar: 1 } },
      ],
      parts: ["wind", "solar"],
    });
    const out = validateStack({
      gestures: [{ do: "highlight", mark: "Spain", note: "{row} adds {value:Spain}" }],
      stack,
      format: "static",
      claim: { takeaway: "Spain added 5 against 2 for France." },
    });
    expect(out.gestures[0].note).toBe("Spain adds 5");
  });

  it("should print a position card's placeholders on the page", async () => {
    const { checkCardsPosition } = await import(
      "../craft/_shared/gesture-position-scrolly.mjs"
    );
    const cards = checkCardsPosition({
      gestures: [{ do: "highlight", mark: "Indonesia", marks: ["Indonesia"] }],
      list: [{ do: "highlight", mark: "Indonesia", card: "{row} stands at {value}." }],
      model: { core: SHARE.rows, rows: SHARE.rows },
      claim: SHARE.claim,
      hooks: undefined,
      fallback: () => "",
    });
    expect(cards[0].prose).toEqual(["Indonesia stands at 90%."]);
  });
});

describe("the text a direction's fonts must cover", () => {
  it("should read a placeholder as the digits it prints, not as braces", async () => {
    const { glyphText } = await import("../craft/_shared/gesture-core.mjs");
    expect(glyphText("{row} reached {value:Indonesia}")).toBe("0123456789 reached Indonesia 0123456789");
  });
});

describe("a placeholder on a map, whose gesture marks a place by its code", () => {
  it("should print the place's name for {row}", () => {
    const rows = [{ key: "NLD", name: "Netherlands", value: 56.9 }, { key: "BEL", name: "Belgium", value: 54.2 }];
    expect(bindPlaceholders([{ do: "name", mark: "NLD", note: "{row}, {value}" }], rows)[0].note).toBe("Netherlands, 56.9");
  });

  it("should point an unknown mark at the mark, not at the placeholder", () => {
    const rows = [{ key: "NLD", name: "Netherlands", value: 56.9 }];
    let said = "";
    try {
      bindPlaceholders([{ do: "name", mark: "Nederlandz", note: "{row}" }], rows);
    } catch (e) {
      said = (e as Error).message;
    }
    expect(said).toContain('mark: "Netherlands"');
  });
});

// sealed6-me-water-stress run 3 (12B, 2026-12-06): the takeaway wrote "3,850.5 per cent" and "1,509.9 per cent"; a note's
// {value} printed "3,850.500 %" and "1,509.933 %", the raw table's three decimals.
describe("a placeholder printed at the takeaway's precision", () => {
  const rows = [{ key: "KWT", name: "Kuwait", value: 3850.5 }, { key: "ARE", name: "United Arab Emirates", value: 1509.933333 }];
  const claim = { takeaway: "In 2022 Kuwait withdrew 3,850.5 per cent of its renewable freshwater, ahead of the United Arab Emirates at 1,509.9 per cent.", unit: "per cent" };
  it("should print as many decimals as the takeaway writes", () => {
    expect(bindPlaceholders([{ do: "name", mark: "ARE", note: "{value} %" }], rows, claim)[0].note).toBe("1,509.9 %");
  });
});

describe("a small reading under a takeaway of whole figures", () => {
  it("should keep the table's decimals rather than print zero", () => {
    const rows = [{ key: "A", name: "Alpha", value: 91 }, { key: "B", name: "Beta", value: 0.4 }];
    expect(bindPlaceholders([{ do: "name", mark: "B", note: "{value}" }], rows, { takeaway: "Alpha reached 91 per cent in 2024." })[0].note).toBe("0.4");
  });
});
