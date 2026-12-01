import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseTag, rescore, resultLines } from "../eval/rescore.ts";
import { localImports } from "../eval/run-eval.ts";

const temps: string[] = [];
afterAll(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), "splash-rescore-"));
  temps.push(d);
  return d;
};

const TAKEAWAY = "Indonesia overtook the world on clean cooking.";
const table = {
  columns: [{ name: "entity", type: "text" }, { name: "code", type: "text" }, { name: "year", type: "number" }, { name: "value", type: "number" }],
  rows: [["Indonesia", "IDN", 2024, 90], ["World", "OWID_WRL", 2024, 75]],
};

/** A kept run as run-eval leaves it, its beat.mjs kept or not (runs before 2026-11 kept no beat.mjs). */
function kept(withModule: boolean) {
  const keep = temp();
  writeFileSync(join(keep, "STORYBOARD.md"), `---\nsubject: Indonesia\ntakeaway: "${TAKEAWAY}"\ncredit: "Source: WHO"\n---\n`);
  writeFileSync(join(keep, "PALETTE.md"), "accent: #0B7A75\n");
  mkdirSync(join(keep, "beats", "1"), { recursive: true });
  mkdirSync(join(keep, "renders", "1"), { recursive: true });
  writeFileSync(join(keep, "beats", "1", "data.json"), JSON.stringify(table));
  if (withModule) writeFileSync(join(keep, "beats", "1", "beat.mjs"), `export default ${JSON.stringify({ title: TAKEAWAY })};`);
  writeFileSync(
    join(keep, "renders", "1", "a.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><text x="52" y="60" font-family="Open Sans" font-size="14">${TAKEAWAY}</text><text x="52" y="100" font-family="Open Sans" font-size="14">Source: WHO</text></svg>`,
  );
  return keep;
}

describe("re-scoring kept runs", () => {
  it("should read the story and the longest arm from a tag", () => {
    expect(parseTag("sealed4-el-world-map-osaurus-qwen-1795927091958")).toEqual({ story: "sealed4-el-world-map", arm: "osaurus-qwen" });
  });

  it("should carry the published completion and headline beside the new reading", async () => {
    const r = await rescore(kept(true), "s-osaurus-1795927091958", { completed: true, faithful: { headline: true, credit: true } }, temp());
    expect([r.completed, r.oldHeadline, r.faithful]).toEqual([true, true, true]);
  }, 60_000);

  it("should report a kept run without beat.mjs as not rescorable rather than faithful", async () => {
    const r = await rescore(kept(false), "s-osaurus-1795927091958", undefined, temp());
    expect([r.faithful, r.notRescorable.length, r.completed]).toEqual([false, 1, null]);
  }, 60_000);

  it("should index results lines by tag, the last line winning", () => {
    const dir = temp();
    writeFileSync(join(dir, "a.jsonl"), `${JSON.stringify({ tag: "t", completed: false })}\nnot json\n`);
    writeFileSync(join(dir, "b.jsonl"), JSON.stringify({ tag: "t", completed: true }));
    expect(resultLines(dir).get("t")?.completed).toBe(true);
  });

  // sealed5-cc-latam-map (12B): beat.mjs imports ./countries.mjs from the kit, which the kept run did not carry.
  it("should name the kit modules a beat imports so the kept run can be re-read", () => {
    const dir = temp();
    writeFileSync(join(dir, "beat.mjs"), `import { readFileSync } from "node:fs";\nimport { iso3Of } from "./countries.mjs";\nimport x from "../up.mjs";\n`);
    expect(localImports(join(dir, "beat.mjs"))).toEqual(["countries.mjs"]);
  });
});
