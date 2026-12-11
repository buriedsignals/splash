// geo-small-subject (2026-12-11): a still map was refused one run in four, because verify-web compares two frames while
// Chrome is still re-drawing the coast's edges after a resize. The harness measures again; a moving picture stays refused.
import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { idleFailures } from "../craft/_shared/verify-failures.mjs";

const BENCH = join(homedir(), ".splash-harness", "bench", "root");
const ready = existsSync(join(BENCH, "package.json"));
const dir = ready ? mkdtempSync(join(BENCH, "stories", "zz-idle-test-")) : "";
afterAll(() => void (dir && rmSync(dir, { recursive: true, force: true })));

const page = (script: string) => `<!doctype html><body><fieldset><input type=radio name=g id=rest checked><input type=radio name=g id=on></fieldset><div class="chart-plot" style="width:300px;height:200px;position:relative"><i style="position:absolute;width:80px;height:80px;background:#000"></i></div><script>const i=document.querySelector("i");${script}</script>`;
const settles = (name: string, script: string) => {
  const file = join(dir, `${name}.html`);
  writeFileSync(file, page(script));
  const run = Bun.spawnSync(["bun", "-e", `const { pictureSettles } = await import(process.argv[1]); console.log(await pictureSettles(process.argv[2], { limitMs: 2500 }));`, join(BENCH, "stories", dir.split("/").pop()!, "idle-picture.mjs"), file], { cwd: BENCH, stdout: "pipe", stderr: "pipe" });
  return `${run.stdout}${run.stderr}`.trim();
};

describe.skipIf(!ready)("a picture that comes to rest", () => {
  if (ready) writeFileSync(join(dir, "idle-picture.mjs"), require("node:fs").readFileSync(join(import.meta.dir, "..", "craft", "_shared", "idle-picture.mjs")));
  it("should settle when it moves only while it lands", () => {
    expect(settles("lands", `let n=0;const t=setInterval(()=>{i.style.left=(n+=20)+"px";if(n>120)clearInterval(t)},60)`)).toBe("true");
  }, 30_000);
  it("should not settle when it never stops moving", () => {
    expect(settles("loops", `let n=0;setInterval(()=>{i.style.left=(n=(n+20)%200)+"px"},60)`)).toBe("false");
  }, 30_000);
  it("should pass a control whose resting option brings the landing picture back", () => {
    expect(settles("returns", `document.querySelector("fieldset").onchange=(e)=>{i.style.left=e.target.id==="on"?"120px":"0px"}`)).toBe("true");
  }, 30_000);
  it("should refuse a control whose resting option does not", () => {
    expect(settles("strays", `document.querySelector("fieldset").onchange=(e)=>{i.style.left=e.target.id==="on"?"120px":"60px"}`)).toBe("false");
  }, 30_000);
});

describe("the idle-frame failures of a verification", () => {
  it("should leave every other failure out", () => {
    const idle = "  - phone: chart-gesture-1: the drawing is still enough  — 377/71286 pixels differ between two idle frames of the same 327x218 rectangle";
    const back = '  - phone: chart-gesture-1: choosing "rest" again restores the landing picture  — 377 of 71286 pixels still differ from the landing view, against a 8-pixel noise floor';
    expect(idleFailures([idle, back, "  - phone: annotation 2 overlaps the axis label"])).toEqual([idle, back]);
  });
});
