// Every refusal names where it broke and what to do next (plan U10, KTD5). One translator — errorText — turns the raw
// runtime errors a beat throws into that; a contract test holds every refusal site of the harness to it.
import { afterAll, describe, expect, it } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyRefusal } from "../eval/refusal-class.ts";
import { offends, refusalSites } from "../eval/refusal-sites.ts";
// @ts-expect-error untyped kit module
import { errorText, runCheck } from "../craft/_shared/guards.mjs";
// @ts-expect-error untyped kit module
import {
  nearestNames,
  validateGestures,
} from "../craft/_shared/gesture-core.mjs";

const ROOT = join(import.meta.dir, "..");
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

/** A beat directory holding beat.mjs and data.json, and the error its line `line` throws. */
const beatError = (source: string, make: () => Error, line: number) => {
  const dir = mkdtempSync(join(tmpdir(), "refusal-"));
  dirs.push(dir);
  writeFileSync(join(dir, "beat.mjs"), source);
  writeFileSync(
    join(dir, "data.json"),
    JSON.stringify({
      columns: [
        { name: "entity" },
        { name: "year" },
        { name: "unemployment_rate" },
      ],
      rows: [
        ["Nevada", 2020, 30.5],
        ["California", 2020, 16.1],
      ],
    }),
  );
  const e = make();
  e.stack = `${e.name}: ${e.message}\n    at build (${join(dir, "beat.mjs")}:${line}:7)\n    at main (/kit/render-beat.mjs:40:3)`;
  return e;
};

describe("errorText on a raw runtime error", () => {
  it("should name the line of a beat that recurses and say a function calls itself", () => {
    const e = beatError(
      "export default {};\nconst f = (x) => f(x);\n",
      () => new RangeError("Maximum call stack size exceeded."),
      2,
    );
    expect(errorText(e)).toMatch(/beat\.mjs line 2.*calls itself/);
  });

  it("should read as class A for a recursion", () => {
    const e = beatError(
      "export default {};\nconst f = (x) => f(x);\n",
      () => new RangeError("Maximum call stack size exceeded."),
      2,
    );
    expect(classifyRefusal(`REFUSED — ${errorText(e)}`)).toBe("a");
  });

  it("should say an empty reduce means the filter kept no row, and name data.json's columns", () => {
    const e = beatError(
      "export default {};\nconst total = rows.filter((r) => r.entity === 'Nevda').reduce((a, b) => a + b);\n",
      () => new TypeError("Reduce of empty array with no initial value"),
      2,
    );
    expect(errorText(e)).toMatch(
      /beat\.mjs line 2.*kept no row.*"entity".*"unemployment_rate"/,
    );
  });

  it("should read as class A for a field read on undefined", () => {
    const e = beatError(
      "export default {};\nconst v = rows.find((r) => r.entity === 'Nevda').value;\n",
      () =>
        new TypeError("Cannot read properties of undefined (reading 'value')"),
      2,
    );
    expect(classifyRefusal(`REFUSED — ${errorText(e)}`)).toBe("a");
  });

  it("should read as class A for a call on something that is not a function", () => {
    const e = beatError(
      "export default {};\nconst v = beat.format(3);\n",
      () =>
        new TypeError(
          "beat.format is not a function. (In 'beat.format(3)', 'beat.format' is undefined)",
        ),
      2,
    );
    expect(classifyRefusal(`REFUSED — ${errorText(e)}`)).toBe("a");
  });

  it("should lead a translated misread field with its line, so it no longer reads as the raw error", () => {
    const e = beatError(
      "export default {};\nconst v = points[0].value;\n",
      () => new TypeError("undefined is not an object (evaluating 'points[0].value')"),
      2,
    );
    const dir = String(e.stack).match(/\((.*)\/beat\.mjs/)?.[1] ?? "";
    writeFileSync(join(dir, "CONTRACT.md"), "`points` = [{ t, v }] per series; `rows` = data.json rows\n");
    expect(errorText(e)).toMatch(/^beat\.mjs line 2 .*broke — undefined is not an object/);
  });

  it("should read as class A for a bare name that is only a field", () => {
    const e = beatError(
      "export default {};\nconst v = format(3);\n",
      () => new ReferenceError("format is not defined"),
      2,
    );
    expect(classifyRefusal(`REFUSED — ${errorText(e)}`)).toBe("a");
  });
});

describe("runCheck when check() compares figures the takeaway never states", () => {
  // sealed5-us-nevada-spike (Qwen3.5-9B, 2026-11-30): the rows read the wrong month, check() was right, and the refusal
  // said "check() is inverted — fix its condition, not the data".
  const story = () => {
    const root = mkdtempSync(join(tmpdir(), "nevada-"));
    dirs.push(root);
    mkdirSync(join(root, "beats", "1"), { recursive: true });
    writeFileSync(
      join(root, "STORYBOARD.md"),
      '---\ntakeaway: "Nevada\'s unemployment rate spiked to 30.5% in April 2020, then falls to 4.7% by October 2026."\n---\n',
    );
    return join(root, "beats", "1");
  };
  const nevada = () => {
    throw new Error(
      "the data no longer makes Nevada the highest unemployment_rate (5.3 against 22.7)",
    );
  };

  it("should send the student to the rows, not to check()'s condition", () => {
    expect(() => runCheck({ check: nevada }, story())).toThrow(
      /rows beat\.mjs reads/,
    );
  });

  it("should still call a check stating the takeaway's own figure inverted", () => {
    const check = () => {
      throw new Error("Nevada reached 30.5");
    };
    expect(() => runCheck({ check }, story())).toThrow(/check\(\) is inverted/);
  });
});

describe("a place given by its code", () => {
  // Plan U10 names "HTI → Chile" from the audit; not reproduced on this HEAD (U8 resolves marks by key). Pinned here.
  const rows = [
    ["HTI", "Haiti", 6],
    ["CHL", "Chile", 100],
    ["GTM", "Guatemala", 51],
    ["HUN", "Hungary", 90],
  ].map(([key, name, value]) => ({ key, name, value }));

  it("should offer Haiti, not Chile, as the closest to HTI", () => {
    expect(nearestNames("HTI", rows)[0]).toBe("Haiti");
  });

  it("should draw the mark HTI as Haiti", () => {
    const { gestures } = validateGestures({
      rows,
      family: "length",
      format: "static",
      gestures: [{ do: "highlight", mark: "HTI" }, { do: "pull-back" }],
      claim: {
        takeaway: "Only 6 per cent of Haitians cooked with clean fuels.",
        subject: "Haiti",
      },
    });
    expect(gestures[0].marks).toEqual(["Haiti"]);
  });
});

describe("the refusal-site contract", () => {
  const sites = refusalSites(
    [join(ROOT, "craft/_shared"), join(ROOT, "src")],
    ROOT,
  );
  const BASELINE = join(
    import.meta.dir,
    "fixtures",
    "refusal-sites-baseline.json",
  );
  const key = (s: { file: string; text: string }) => `${s.file} ${s.text}`;

  it("should find no gesture refusal without a fix or a next step", () => {
    expect(
      sites.filter((s) => s.kind === "GestureRefusal" && offends(s)).map(key),
    ).toEqual([]);
  });

  it("should add no thrown error without a next step beyond the recorded baseline", () => {
    const known = new Set(
      JSON.parse(readFileSync(BASELINE, "utf8")) as string[],
    );
    expect(
      sites
        .filter((s) => s.kind === "Error" && offends(s) && !known.has(key(s)))
        .map(key),
    ).toEqual([]);
  });

  it("should flag a gesture refusal that carries neither", () => {
    const dir = mkdtempSync(join(tmpdir(), "sites-"));
    dirs.push(dir);
    writeFileSync(
      join(dir, "k.mjs"),
      'throw new GestureRefusal("gestures[0]", `the mark is wrong`);\n',
    );
    expect(refusalSites([dir], dir).filter(offends).length).toBe(1);
  });

  it("should not count an undefined third argument as a fix", () => {
    const dir = mkdtempSync(join(tmpdir(), "sites-"));
    dirs.push(dir);
    writeFileSync(join(dir, "k.mjs"), 'throw new GestureRefusal("gestures[0]", `the mark is wrong`, undefined);\n');
    expect(refusalSites([dir], dir).filter(offends).length).toBe(1);
  });

  it("should pass that refusal once it carries a fix", () => {
    const dir = mkdtempSync(join(tmpdir(), "sites-"));
    dirs.push(dir);
    writeFileSync(
      join(dir, "k.mjs"),
      'throw new GestureRefusal("gestures[0]", `the mark is wrong`, { remove: 0 });\n',
    );
    expect(refusalSites([dir], dir).filter(offends).length).toBe(0);
  });
});
