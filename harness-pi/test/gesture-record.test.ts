import { describe, expect, it } from "bun:test";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importBeat } from "../craft/_shared/guards.mjs";
import {
  beatNames,
  dataNames,
  gestureTools,
  listNames,
  prepareGestureArguments,
} from "../src/tools/gestures.ts";

const table = {
  columns: [
    { name: "Entity", type: "text" },
    { name: "Year", type: "number" },
    { name: "Share", type: "number" },
  ],
  rows: [
    ["France", 2023, 60],
    ["France", 2024, 65],
    ["Poland", 2023, 20],
    ["Poland", 2024, 25],
    ["Spain", 2024, 50],
  ],
};

function story(front: string) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "splash-record-")));
  const storyDir = join(root, "stories", "s");
  const beatDir = join(storyDir, "beats", "1");
  mkdirSync(beatDir, { recursive: true });
  writeFileSync(join(storyDir, "STORYBOARD.md"), `---\n${front}\n---\n`);
  writeFileSync(join(beatDir, "data.json"), JSON.stringify(table));
  return { root, storyDir, beatDir };
}

describe("importBeat", () => {
  it("should replace the model's check() with code's and take the recorded gestures", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `import { readFileSync } from "node:fs"; JSON.parse(readFileSync(new URL("./data.json", import.meta.url)));\nexport default { title: "t", check: () => { throw new Error("inverted"); }, gestures: [{ do: "name", mark: "x" }] };`,
    );
    writeFileSync(
      join(beatDir, "gestures.json"),
      JSON.stringify({ gestures: [{ do: "highlight", mark: "France" }] }),
    );
    const beat = await importBeat(beatDir);
    expect(() => beat.check()).not.toThrow();
    expect(beat.gestures).toEqual([{ do: "highlight", mark: "France" }]);
  });
});

describe("record_gestures", () => {
  it("should offer data.json's names, its times and time · entity pairs", () => {
    expect(dataNames(table)).toEqual(
      expect.arrayContaining(["France", "2024", "2024 · Poland"]),
    );
  });

  it("should refuse an invented name with the closest drawn ones, writing nothing", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight", "compare"] },
    );
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "highlight", mark: "Polska" }],
      }),
    ).rejects.toThrow(
      /"Polska" is not a name the beat draws — the closest are "Poland"/,
    );
    expect(() => readFileSync(join(beatDir, "gestures.json"))).toThrow();
  });

  it("should write the gestures a valid list declares", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight", "compare"] },
    );
    await (recordGestures as any).execute("1", {
      gestures: [
        { do: "compare", marks: ["France", "Poland"], note: "65 vs 25" },
      ],
    });
    expect(
      JSON.parse(readFileSync(join(beatDir, "gestures.json"), "utf8"))
        .gestures[0].marks,
    ).toEqual(["France", "Poland"]);
  });

  it("should refuse a gesture the kit does not draw", async () => {
    const { root, storyDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "zoom", mark: "France" }],
      }),
    ).rejects.toThrow(/not a gesture this kit draws — one of highlight/);
  });

  it("should follow the names beat.mjs draws once it is written", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures, refresh } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { rows: [{ name: "Pologne", value: 25 }, { name: "France", value: 65 }] };`,
    );
    refresh();
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "highlight", mark: "Pologne" }],
      }),
    ).resolves.toBeDefined();
  });

  it("should read a mark written as a set of quoted names as that list", () => {
    const out = prepareGestureArguments({
      gestures: [
        { do: "filter", mark: '{"KHM","TLS"}' },
        { do: "highlight", mark: '{"KHM"}' },
      ],
    }) as any;
    expect(out.gestures.map((g: any) => g.mark)).toEqual([
      ["KHM", "TLS"],
      "KHM",
    ]);
  });

  it("should drop at once, not refuse, a name with no drawn name close to it, recording the rest", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    const out = await (recordGestures as any).execute("1", {
      gestures: [
        { do: "highlight", mark: "France" },
        { do: "highlight", mark: "PRK" },
      ],
    });
    expect(
      JSON.parse(readFileSync(join(beatDir, "gestures.json"), "utf8")).gestures,
    ).toEqual([{ do: "highlight", mark: "France" }]);
    expect(out.content[0].text).toMatch(
      /dropped gestures\[1\] \(highlight on "PRK"/,
    );
  });

  it("should drop a gesture refused twice for a name the beat does not draw, recording the rest", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight", "compare"] },
    );
    const list = [
      { do: "highlight", mark: "France" },
      { do: "compare", marks: ["Polska", "France"] },
    ];
    await expect(
      (recordGestures as any).execute("1", { gestures: list }),
    ).rejects.toThrow(/A second unknown name drops this gesture/);
    await (recordGestures as any).execute("1", { gestures: list });
    expect(
      JSON.parse(readFileSync(join(beatDir, "gestures.json"), "utf8")).gestures,
    ).toEqual([{ do: "highlight", mark: "France" }]);
  });

  it("should list the names a write's result offers, counting the rest", () => {
    expect(listNames(Array.from({ length: 82 }, (_, i) => `n${i}`))).toEndWith(
      "… and 2 more",
    );
  });

  it("should take one gesture on a set of rows given as a mark list", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    await (recordGestures as any).execute("1", {
      gestures: [
        { do: "highlight", mark: ["France", "Spain"], note: "2 pays" },
      ],
    });
    expect(
      JSON.parse(readFileSync(join(beatDir, "gestures.json"), "utf8"))
        .gestures[0].mark,
    ).toEqual(["France", "Spain"]);
  });

  it("should refuse the same list twice in a row when it does not render itself", async () => {
    const { root, storyDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    const list = [{ do: "highlight", mark: "France" }];
    await (recordGestures as any).execute("1", { gestures: list });
    await expect(
      (recordGestures as any).execute("1", { gestures: list }),
    ).rejects.toThrow(/already recorded: render it/);
  });

  // G1a, 2026-11-07: a reference with no value was drawn at NaN; refused instead, a 12B resent it nine times.
  it("should fill a reference's missing value from the figure its note states", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["reference"] },
    );
    await (recordGestures as any).execute("1", {
      gestures: [{ do: "reference", mark: "France", note: "Moyenne : 65,1 %" }],
    });
    expect(
      JSON.parse(readFileSync(join(beatDir, "gestures.json"), "utf8"))
        .gestures[0].value,
    ).toBe(65.1);
  });

  it("should drop, not refuse, a reference whose note states no figure", async () => {
    const { root, storyDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight", "reference"] },
    );
    const out = await (recordGestures as any).execute("1", {
      gestures: [
        { do: "highlight", mark: "France" },
        { do: "reference", note: "la moyenne" },
      ],
    });
    expect(out.content[0].text).toContain(
      "dropped gestures[1] (reference with no value",
    );
  });

  it("should render on record and return the render's words", async () => {
    const { root, storyDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      {
        beat: "1",
        gestures: ["highlight"],
        render: async () => "REFUSED — gestures[0].note: …",
      },
    );
    const out = await (recordGestures as any).execute("1", {
      gestures: [{ do: "highlight", mark: "France" }],
    });
    expect(out.content[0].text).toContain(
      "rendered:\nREFUSED — gestures[0].note",
    );
  });

  it("should know a composed name when each of its parts is drawn (a row at one of its series)", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures, refresh } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["compare"] },
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { series: ["2015", "2024"], rows: [{ name: "Pologne", values: [20, 37] }, { name: "France", values: [90, 95] }] };`,
    );
    refresh();
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [
          { do: "compare", marks: ["Pologne · 2024", "France · 2024"] },
        ],
      }),
    ).resolves.toBeDefined();
  });

  it("should refuse a video list that is not three gestures, before any render", async () => {
    const { root, storyDir } = story("claimShape: none");
    const { recordGestures } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight", "reveal"], format: "video" },
    );
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "reveal" }, { do: "highlight", mark: "France" }],
      }),
    ).rejects.toThrow(/exactly three gestures/);
  });
});

describe("importBeat on a beat.mjs that exports nothing", () => {
  it("should say to end it with export default, not crash", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `import { readFileSync } from "node:fs"; JSON.parse(readFileSync(new URL("./data.json", import.meta.url)));`,
    );
    writeFileSync(
      join(beatDir, "gestures.json"),
      JSON.stringify({ gestures: [] }),
    );
    await expect(importBeat(beatDir)).rejects.toThrow(/exports no object/);
  });
});

// gx-flow-map scrolly (Qwen3.5-9B, mvq86): `const [ENTITY, CODE, MONTH, PEOPLE] = [col("code"), col("month"),
// col("people")]` shifted every column by one, so CODE read the month; beat.mjs's own check then refused "2026-06 has
// no French name" render after render, and nothing pointed at the line that caused it.
describe("importBeat on names and values that do not line up", () => {
  const shifted = `import { readFileSync } from "node:fs";\nconst table = JSON.parse(readFileSync(new URL("./data.json", import.meta.url)));\nconst col = (n) => table.columns.findIndex((c) => c.name === n);\nconst [ENTITY, YEAR, SHARE, CODE] = [col("Entity"), col("Year"), col("Share")];\nexport default { title: "t" };`;
  it("should refuse more names than values, naming the line and a value that works", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(join(beatDir, "beat.mjs"), shifted);
    await expect(importBeat(beatDir)).rejects.toThrow(
      /line 4.*4 names for 3 values.*const \[ENTITY, YEAR, SHARE\] = \[col\("Entity"\), col\("Year"\), col\("Share"\)\]/,
    );
  });
  // gx-area scrolly (Qwen3.5-9B, mvq93): [ENTITY, YEAR, ANNUAL] = [col("Year"), col("Annual CO₂ emissions")]; the fix
  // kept the first two names and paired ENTITY with "Year", because ANNUAL only begins its column's name.
  it("should pair a name to the column whose name it begins, not keep the first names", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      shifted.replace(
        /const \[.*\];/,
        'const [ENTITY, YEAR, ANNUAL] = [col("Year"), col("Annual CO₂ emissions")];',
      ),
    );
    await expect(importBeat(beatDir)).rejects.toThrow(
      /ENTITY is undefined.*const \[YEAR, ANNUAL\] = /,
    );
  });
  it("should pass names and values of the same length", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(join(beatDir, "beat.mjs"), shifted.replace(", CODE]", "]"));
    await expect(importBeat(beatDir)).resolves.toBeTruthy();
  });
});

// gx-flow-map scrolly (Qwen3.5-9B, mvq86): `MONTHS[Number(mm)]` on a 0-based list named the data's 2026-06 "juillet
// 2026" in the unit and every card; no check knew a printed month from the data's own.
describe("importBeat on a month the data does not hold", () => {
  const monthly = (unit: string) => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "code", type: "text" },
          { name: "month", type: "text" },
          { name: "people", type: "number" },
        ],
        rows: [
          ["DEU", "2026-06", 10],
          ["POL", "2026-06", 8],
        ],
      }),
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `import { readFileSync } from "node:fs"; JSON.parse(readFileSync(new URL("./data.json", import.meta.url)));\nexport default { title: "t", unit: ${JSON.stringify(unit)} };`,
    );
    return beatDir;
  };
  it("should refuse a printed month off the data's, naming the field and the month that works", async () => {
    await expect(
      importBeat(monthly("personnes, juillet 2026")),
    ).rejects.toThrow(/unit.*juillet 2026.*2026-06.*juin 2026/);
  });
  it("should pass the data's own month", async () => {
    await expect(
      importBeat(monthly("personnes, juin 2026")),
    ).resolves.toBeTruthy();
  });
});

describe("the contract a craft session reads", () => {
  it("should ask a still to record its gestures through record_gestures", async () => {
    const { contractText } = await import("../src/craft-kit.ts");
    expect(
      await contractText(
        join(import.meta.dirname, "..", "craft", "static", "sankey.gestures"),
        "static",
      ),
    ).toContain("record_gestures");
  });

  it("should keep a page's gestures in beat.mjs, the check still code's", async () => {
    const { contractText } = await import("../src/craft-kit.ts");
    const text = await contractText(
      join(import.meta.dirname, "..", "craft", "web", "sankey.gestures"),
      "web",
    );
    expect([
      text.includes("record_gestures"),
      text.includes("Do not write `check()`"),
    ]).toEqual([false, true]);
  });
});

// Replay scan 2026-11-07: 17 record_gestures calls refused by the schema since 2026-10-28, each naming a
// mark as the row it meant ({ name: "Brunei" }, { key: "RUS" }, { series, t, value }). Pi prepares the
// arguments before it validates them, so the row is read back to its name there.
describe("record_gestures arguments", () => {
  const { root, storyDir } = story("claimShape: none");
  const { recordGestures } = gestureTools(
    { root, storyDir },
    { beat: "1", gestures: ["highlight", "reveal", "bracket"] },
  );

  it("should name a mark given as a row object by its name", () => {
    const args = recordGestures.prepareArguments!({
      gestures: [{ do: "reveal", mark: [{ name: "Brunei" }, { key: "RUS" }] }],
    });
    expect(args.gestures[0].mark).toEqual(["Brunei", "RUS"]);
  });

  it("should name a series point by its time and series", () => {
    const args = recordGestures.prepareArguments!({
      gestures: [
        {
          do: "bracket",
          mark: { series: "Switzerland", t: 1858, value: 146560 },
        },
      ],
    });
    expect(args.gestures[0].mark).toBe("1858 · Switzerland");
  });

  it("should leave string marks as they are", () => {
    const given = {
      gestures: [
        { do: "highlight", mark: "France", marks: ["France", "Poland"] },
      ],
    };
    expect(recordGestures.prepareArguments!(given)).toEqual(given);
  });
});

// Replay scan 2026-11-07: "Export named 'data' not found" (2 of 11 recovered) and "readFileSync is not defined"
// (2 of 5): the hint showed readFileSync(...) without its import lines, and never said data.json has no named export.
describe("a beat that throws while loading", () => {
  it("should be told the import lines its reading code needs", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `import { data } from "./data.json";\nexport default { title: "t", rows: data };`,
    );
    await expect(importBeat(beatDir)).rejects.toThrow(
      /import \{ readFileSync \} from "node:fs"; import \{ join \} from "node:path";/,
    );
  });

  it("should be told data.json has no named export when it imports one", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `import { data } from "./data.json";\nexport default { title: "t", rows: data };`,
    );
    await expect(importBeat(beatDir)).rejects.toThrow(
      /data\.json is not a module to import from/,
    );
  });

  // gx-cartogram web (Qwen, 2026-11-15): fr(null) on its own mean threw "null is not an object"; the refusal showed
  // data.json's shape, which the beat already read right, and three crafts stopped on the same failure.
  it("should be shown the beat line that threw", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `const mean = [1].find((v) => v > 1) ?? null;\nconst label = mean.toFixed(1);\nexport default { title: label, rows: [] };`,
    );
    await expect(importBeat(beatDir)).rejects.toThrow(
      /beat\.mjs line 2: "?const label = mean\.toFixed\(1\);/,
    );
  });
});

// gx-proportional-symbol static (12B, 2026-11-13): the render refused mark "whole" and offered "site 1"; record_gestures
// accepted "whole" and refused "site 1" (a rank name the kit gives, in neither data.json nor beat.mjs). The two guards
// sent the model back and forth until the craft stopped. The render's names are the authority.
describe("record_gestures and the render's names", () => {
  it("should accept a name the render offered as a value that works", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures, refresh } = gestureTools(
      { root, storyDir },
      {
        beat: "1",
        gestures: ["highlight"],
        render: async () =>
          `REFUSED — gestures[0].mark: "whole" is not a drawn row; the closest is "site 1" — a value that works: "site 1"`,
      },
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { title: "Un centième des sites", rows: [{ name: "x" }] };`,
    );
    refresh();
    await (recordGestures as any).execute("1", {
      gestures: [{ do: "highlight", mark: "x" }],
    });
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "highlight", mark: "site 1" }],
      }),
    ).resolves.toBeDefined();
  });

  it("should refuse whole as a mark as a name the beat does not draw (its own guard never fired and was removed 2026-11-20)", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures, refresh } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { rows: [{ name: "Pologne" }] };`,
    );
    refresh();
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "highlight", mark: "whole" }],
      }),
    ).rejects.toThrow(/"whole" is not a name the beat draws/);
  });

  it("should keep whole as a bracket's of", async () => {
    const { root, storyDir, beatDir } = story("claimShape: none");
    const { recordGestures, refresh } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["bracket"] },
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { rows: [{ name: "Pologne" }] };`,
    );
    refresh();
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "bracket", mark: "Pologne", of: ["whole"] }],
      }),
    ).resolves.toBeDefined();
  });
});

// gx-proportional-symbol static (12B, 2026-11-13, m3): the column-mapped beat holds no "site 1" and no "Nuclear", yet the
// kit draws both; record_gestures refused them four times and the craft never reached a render to learn them.
describe("the names a column-mapped kit draws", () => {
  const kit = join(
    import.meta.dirname,
    "..",
    "craft",
    "static",
    "proportional-symbol-symbol-bubble-map.gestures",
  );
  const beatWith = () => {
    const dir = mkdtempSync(join(tmpdir(), "beat-names-"));
    copyFileSync(join(kit, "names.mjs"), join(dir, "names.mjs"));
    writeFileSync(
      join(dir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "country" },
          { name: "fuel" },
          { name: "capacity_mw" },
          { name: "lon" },
          { name: "lat" },
        ],
        rows: [
          ["France", "Nuclear", 5000, 2, 47],
          ["Norway", "Hydro", 900, 8, 60],
        ],
      }),
    );
    writeFileSync(
      join(dir, "beat.mjs"),
      `export default { title: "t", lon: "lon", lat: "lat", value: "capacity_mw", name: "country", subject: { column: "fuel", equals: "Nuclear" }, where: {} };`,
    );
    return dir;
  };

  it("should list a circle's rank name", () => {
    expect(beatNames(beatWith())).toContain("site 1");
  });

  it("should list a group the subject column holds", () => {
    expect(beatNames(beatWith())).toContain("Nuclear");
  });

  it("should list a place the name column holds", () => {
    expect(beatNames(beatWith())).toContain("Norway");
  });
});

// sealed2-fr-europe-lowest run 12 (Qwen3.5-9B on Osaurus, 2026-11-25): the beat looked "UKR" up in entity — it is a code —
// and read ukr.fert on undefined; then called code.toUpperCase() on the aggregates' empty codes. Three renders, each told
// the columns again, none told which column holds the value it looked for, or that some cells are empty.
describe("a beat whose lookup finds no row", () => {
  const coded = {
    columns: [
      { name: "entity", type: "text" },
      { name: "code", type: "text" },
      { name: "rate", type: "number" },
    ],
    rows: [
      ["Ukraine", "UKR", 0.98],
      ["Malta", "MLT", 1.1],
      ["Africa", null, 4.1],
      ["Europe", null, 1.4],
    ],
  };
  const read = `import { readFileSync } from "node:fs"; import { join } from "node:path";
const t = JSON.parse(readFileSync(join(import.meta.dirname, "data.json"), "utf8"));
const rows = t.rows.map((r) => ({ entity: r[0], code: r[1], rate: r[2] }));`;
  function beat(body: string) {
    const { beatDir } = story("claimShape: none");
    writeFileSync(join(beatDir, "data.json"), JSON.stringify(coded));
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `${read}\n${body}\nexport default { title: "t" };`,
    );
    return beatDir;
  }

  it("should name the column that holds the value the beat looked for", async () => {
    const dir = beat(
      `const ukr = rows.find((r) => r.entity === "UKR");\nconst v = ukr.rate;`,
    );
    await expect(importBeat(dir)).rejects.toThrow(
      /"UKR" is a value of column "code", not of "entity"/,
    );
  });

  it("should say when a value the beat looked for is in no column", async () => {
    const dir = beat(
      `const x = rows.find((r) => r.entity === "Atlantis");\nconst v = x.rate;`,
    );
    await expect(importBeat(dir)).rejects.toThrow(
      /no cell of data\.json is "Atlantis"/,
    );
  });

  // sealed2-fr-france-italie run 5 (Qwen3.5-9B on Osaurus, 2026-11-26): "France" sat in entity and entity_fr, "Italie" only
  // in entity_fr; told one column each, the beat filtered on both and found no row for six renders.
  it("should name one column for every value the beat compares when one column holds them all", async () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "data.json"),
      JSON.stringify({
        columns: [
          { name: "entity", type: "text" },
          { name: "rate", type: "number" },
          { name: "entity_fr", type: "text" },
        ],
        rows: [
          ["France", 1.6, "France"],
          ["Italy", 1.2, "Italie"],
        ],
      }),
    );
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `${read}
const pts = t.rows.map((r) => ({ series: r[0], v: r[1] }));
const fr = pts.find((p) => p.series === "France");
const it = pts.find((p) => p.series === "Italie");
const v = fr.v + it.v;
export default { title: "t" };`,
    );
    await expect(importBeat(beatDir)).rejects.toThrow(
      /"France" is a value of column "entity_fr".*"Italie" is a value of column "entity_fr"/,
    );
  });

  it("should name the column with empty cells and a row that has one", async () => {
    const dir = beat(`const codes = rows.map((r) => r.code.toUpperCase());`);
    await expect(importBeat(dir)).rejects.toThrow(
      /column "code" is empty on 2 of 4 rows \(e\.g\. "Africa"\): skip them/,
    );
  });
});

// sealed2-wp-rwanda-top seeded (Qwen3.5-9B on Osaurus, 2026-11-26): the beat's year filter kept no row, so the names it
// "drew" were its title and limits sentences; record_gestures refused "Rwanda" and offered the title as the closest name,
// and Qwen read data.json four times until the craft stopped. Nothing said its rows were empty.
describe("a beat whose rows are empty", () => {
  const TITLE = "Rwanda had the highest share of women in parliament in 2025.";
  const empty = () => {
    const s = story("claimShape: none");
    writeFileSync(
      join(s.beatDir, "beat.mjs"),
      `export default { title: [${JSON.stringify(TITLE)}], limits: ["Lower chamber only."], rows: [] };`,
    );
    return s;
  };

  it("should not list the beat's title as a name it draws", () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { title: [${JSON.stringify(TITLE)}], rows: [{ name: "Rwanda", value: 63.8 }] };`,
    );
    expect(beatNames(beatDir)).not.toContain(TITLE);
  });

  it("should list a name past the 3000th row of a beat that keeps every year", () => {
    const { beatDir } = story("claimShape: none");
    writeFileSync(
      join(beatDir, "beat.mjs"),
      `export default { rows: [...Array.from({ length: 5000 }, (_, i) => ({ key: "C" + i, value: i })), { key: "PRK", value: 22 }] };`,
    );
    expect(beatNames(beatDir)).toContain("PRK");
  });

  it("should say the rows are empty when a name is refused", async () => {
    const { root, storyDir } = empty();
    const { recordGestures, refresh } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    refresh();
    await expect(
      (recordGestures as any).execute("1", {
        gestures: [{ do: "highlight", mark: "Rwandaa" }],
      }),
    ).rejects.toThrow(/rows is an empty list/);
  });

  it("should tell the write that its rows are empty", () => {
    const { root, storyDir } = empty();
    const { refresh, emptied } = gestureTools(
      { root, storyDir },
      { beat: "1", gestures: ["highlight"] },
    );
    refresh();
    expect(emptied()).toMatch(/rows is an empty list/);
  });
});
