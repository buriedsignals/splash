import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claimCheck, runCheck } from "../craft/_shared/guards.mjs";
import { runUnitsCheck } from "../craft/_shared/gesture-family-units.mjs";

const table = {
  columns: [{ name: "Entity", type: "text" }, { name: "Year", type: "number" }, { name: "Share", type: "number" }],
  rows: [["France", 2023, 60], ["France", 2024, 65], ["Poland", 2023, 20], ["Poland", 2024, 25], ["Spain", 2024, 50]],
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

describe("claimCheck", () => {
  it("should pass a recorded maximum the data holds at the latest year", () => {
    const { beatDir } = story("claimShape: maximum\nclaimColumn: Share\nclaimEntity: France");
    expect(() => claimCheck(beatDir)()).not.toThrow();
  });

  it("should refuse a recorded maximum the data no longer holds", () => {
    const { beatDir } = story("claimShape: maximum\nclaimColumn: Share\nclaimEntity: Spain");
    expect(() => claimCheck(beatDir)()).toThrow(/no longer makes Spain the highest Share in 2024 \(50 against 65\)/);
  });

  it("should refuse a comparison whose direction the data reverses", () => {
    const { beatDir } = story("claimShape: comparison\nclaimColumn: Share\nclaimEntity: Poland\nclaimVersus: France\nclaimDirection: greater");
    expect(() => claimCheck(beatDir)()).toThrow(/no longer puts Poland above France/);
  });

  it("should decide nothing for a claim recorded as none", () => {
    const { beatDir } = story("claimShape: none");
    expect(() => claimCheck(beatDir)()).not.toThrow();
  });
});


// sealed2-fr-europe-lowest (Qwen3.5-9B on Osaurus, 2026-11-25): the storyboard grounded "the lowest fertility rate in
// Europe" over Europe's rows, and the kit's check compared Ukraine with the whole world — Macao's 0.662 refused the beat
// three times, each refusal telling the model its check() was inverted.
describe("claimCheck — the region the takeaway names", () => {
  const world = {
    columns: [{ name: "entity", type: "text" }, { name: "code", type: "text" }, { name: "year", type: "number" }, { name: "rate", type: "number" }],
    rows: [["Ukraine", "UKR", 2023, 0.98], ["Malta", "MLT", 2023, 1.1], ["Macao", "MAC", 2023, 0.66]],
  };
  const front = (takeaway: string) =>
    `takeaway: "${takeaway}"\nclaimShape: minimum\nclaimColumn: rate\nclaimEntity: Ukraine`;
  const regional = (takeaway: string) => {
    const s = story(front(takeaway));
    writeFileSync(join(s.beatDir, "data.json"), JSON.stringify(world));
    return s.beatDir;
  };

  it("should decide a minimum in Europe over Europe's rows", () => {
    expect(() => claimCheck(regional("In 2023 Ukraine had the lowest rate in Europe, 0.98."))()).not.toThrow();
  });

  it("should still decide a minimum with no region over every row", () => {
    expect(() => claimCheck(regional("In 2023 Ukraine had the lowest rate, 0.98."))()).toThrow(/0\.98 against 0\.66/);
  });
});

// The same run: the kit's own check refused, and the refusal told the model "check() is inverted — fix its
// condition", a check beat.mjs no longer writes. The model read data.json three times looking for it.
describe("runCheck — a check the kit derived", () => {
  it("should not tell the model to fix a check beat.mjs does not write", () => {
    const beatDir = (() => {
      const s = story(`takeaway: "In 2024 Spain had the highest share."\nclaimShape: maximum\nclaimColumn: Share\nclaimEntity: Spain`);
      return s.beatDir;
    })();
    expect(() => runCheck({ check: claimCheck(beatDir) })).toThrow(/not beat\.mjs's/);
  });

  it("should not tell the model to fix the kit's check in the units kit either", () => {
    const beatDir = story(`takeaway: "In 2024 Spain had the highest share."\nclaimShape: maximum\nclaimColumn: Share\nclaimEntity: Spain`).beatDir;
    expect(() => runUnitsCheck({ check: claimCheck(beatDir) }, { groups: [], total: 0 })).toThrow(/not beat\.mjs's/);
  });

  it("should keep the inverted-condition hint for a check beat.mjs wrote", () => {
    expect(() => runCheck({ check: () => { throw new Error("Spain is not the highest"); } })).toThrow(/check\(\) is inverted/);
  });
});

describe("regions.mjs — carried from the storyboard skill", () => {
  it("should be byte for byte the storyboard's canonical file", () => {
    const here = join(import.meta.dirname, "..", "craft", "_shared", "regions.mjs");
    const canonical = join(import.meta.dirname, "..", "..", "skills", "storyboard", "scripts", "regions.mjs");
    expect(readFileSync(here, "utf8")).toBe(readFileSync(canonical, "utf8"));
  });
});

// sealed5-us-nevada-spike (Qwen3.5-9B, Osaurus, 2026-11-30): a "month" column of "2020-04" strings was read as no time
// at all, so the check compared Nevada's first row (5.3, 2017) with every other row of every month (22.7) and refused
// "the highest of any state" three times. The time the takeaway names is the check's time.
describe("claimCheck — a monthly table and the time the takeaway names", () => {
  const monthly = {
    columns: [{ name: "entity", type: "text" }, { name: "month", type: "date" }, { name: "rate", type: "number" }],
    rows: [["Nevada", "2017-01", 5.3], ["Michigan", "2017-01", 5.0], ["Nevada", "2020-04", 30.5], ["Michigan", "2020-04", 22.7], ["Nevada", "2026-10", 4.7], ["Michigan", "2026-10", 5.1]],
  };
  const beat = (takeaway: string) => {
    const s = story(`takeaway: "${takeaway}"\nclaimShape: maximum\nclaimColumn: rate\nclaimEntity: Nevada`);
    writeFileSync(join(s.beatDir, "data.json"), JSON.stringify(monthly));
    return s.beatDir;
  };
  it("should pass a maximum the data holds in the month the takeaway names", () => {
    expect(() => claimCheck(beat("Nevada's rate reached 30.5 per cent in April 2020, the highest of any state"))()).not.toThrow();
  });
  it("should decide a takeaway that names no month at the latest month", () => {
    expect(() => claimCheck(beat("Nevada has the highest rate of any state"))()).toThrow(/highest rate in 2026-10 \(4\.7 against 5\.1\)/);
  });
  it("should refuse a maximum the named month does not hold", () => {
    expect(() => claimCheck(beat("Nevada had the highest rate of any state in October 2026"))()).toThrow(/no longer makes Nevada the highest rate/);
  });
});
