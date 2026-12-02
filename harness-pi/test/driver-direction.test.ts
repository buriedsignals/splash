import { afterAll, describe, expect, it } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  directionPrepScript,
  newsroomTypefaces,
} from "../src/direction-prep.ts";

// U22 (R16): the newsroom's typefaces, and the words each register sets, reach the run's direction.
const REPO = join(import.meta.dirname, "..", "..");
const roots: string[] = [];

async function directionFor(
  typefaces: string | null,
  takeaway = "Coal fell by half in a decade",
  staged = false,
) {
  const root = mkdtempSync(join(tmpdir(), "direction-"));
  roots.push(root);
  // A run's root holds shared/ and skills/, never harness-pi/ (eval/run-eval.ts stages it that way).
  if (staged)
    for (const dir of ["shared", "skills", "node_modules"])
      symlinkSync(join(REPO, dir), join(root, dir));
  writeFileSync(
    join(root, "NEWSROOM.md"),
    `---\nname: Test\nbrandColor: "#0B7A75"\nground: "#FFFFFF"\n${typefaces === null ? "" : `typefaces: ${typefaces}\n`}---\n`,
  );
  const storyDir = join(root, "stories", "s");
  mkdirSync(join(storyDir, ".harness"), { recursive: true });
  writeFileSync(
    join(storyDir, "PALETTE.md"),
    `---\nground: "#FFFFFF"\naccent: "#0B7A75"\norigin: newsroom\n---\n`,
  );
  const prep = join(storyDir, ".harness", "direction.mjs");
  writeFileSync(
    prep,
    directionPrepScript({
      repo: staged ? root : REPO,
      storyDir,
      typefaces: newsroomTypefaces(root),
      takeaway,
    }),
  );
  const run = Bun.spawnSync(["bun", prep]);
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  return readFileSync(join(storyDir, "DIRECTION.md"), "utf8");
}
afterAll(() =>
  roots.forEach((r) => rmSync(r, { recursive: true, force: true })),
);

describe("the newsroom's typefaces", () => {
  it("should be read from NEWSROOM.md's frontmatter", () => {
    const root = mkdtempSync(join(tmpdir(), "direction-"));
    roots.push(root);
    writeFileSync(
      join(root, "NEWSROOM.md"),
      `---\nname: T\ntypefaces: "Source Serif 4, Inter"\n---\n`,
    );
    expect(newsroomTypefaces(root)).toEqual(["Source Serif 4", "Inter"]);
  });
  it("should set the direction's registers in the newsroom's faces", async () => {
    const md = await directionFor("Source Serif 4, Inter");
    expect(md).toContain("| display | Source Serif 4 |");
  });
  it("should keep the ladder when the newsroom names no typefaces", async () => {
    const md = await directionFor(null);
    expect(md).not.toMatch(/Source Serif 4|Inter \|/);
  });
  it("should compose in a run's root, which holds no harness-pi/", async () => {
    const md = await directionFor("Source Serif 4, Inter", undefined, true);
    expect(md).toContain("| display | Source Serif 4 |");
  });
  it("should report a face it cannot use as refused, by name", async () => {
    const md = await directionFor("Not A Real Face Anywhere, Inter");
    expect(md).toMatch(
      /## Typefaces[\s\S]*Not A Real Face Anywhere — refused: /,
    );
  });
});
