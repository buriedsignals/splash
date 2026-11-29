import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attributionRefusal } from "../src/figure-attribution.ts";

// A synthetic beat on disk, read the way render_beat and the driver's final render read it.
const dirs: string[] = [];
function beat(module: string, staged?: unknown) {
  const dir = mkdtempSync(join(tmpdir(), "attr-hook-"));
  dirs.push(dir);
  writeFileSync(
    join(dir, "data.json"),
    JSON.stringify({
      columns: [{ name: "entity" }, { name: "code" }, { name: "year" }, { name: "value" }],
      rows: [
        ["North Vale", "NVL", 2024, 31.2],
        ["Vale", "VAL", 2024, 88.7],
      ],
    }),
  );
  writeFileSync(join(dir, "beat.mjs"), module);
  if (staged) writeFileSync(join(dir, "gestures.json"), JSON.stringify(staged));
  return dir;
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe("attributionRefusal", () => {
  it("should refuse a beat whose note gives a place another place's figure", async () => {
    const dir = beat(`export default { title: "Vale leads", gestures: [{ note: "North Vale: 88.7 %" }] };`);
    expect(await attributionRefusal(dir, "1")).toStartWith("REFUSED — gestures[0].note");
  });

  it("should pass a beat whose figures are its places' own", async () => {
    const dir = beat(`export default { title: "Vale leads", gestures: [{ note: "North Vale: 31.2 %" }] };`);
    expect(await attributionRefusal(dir, "1")).toBeNull();
  });

  it("should read the recorded staging instead of beat.mjs's gestures", async () => {
    const dir = beat(
      `export default { title: "Vale leads", gestures: [{ note: "North Vale: 31.2 %" }] };`,
      [{ note: "North Vale: 88.7 %" }],
    );
    expect(await attributionRefusal(dir, "1")).toStartWith("REFUSED — gestures[0].note");
  });
});
