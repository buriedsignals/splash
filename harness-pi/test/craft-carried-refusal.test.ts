// sealed6-syria-refugees-flow (qwen3.5-9b, 2026-12-10): the scrolly flow kit's first session ended on "SDN has no English
// name in this beat"; the run opened a second session on the same kit, whose first message asked for write_file "from
// the worked example" and whose reads said beat.mjs "has not been rendered yet". The model read for sixteen turns and
// stopped without a record. A new session on the same kit, over the same unchanged beat.mjs, opens on that refusal.
import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carriedRefusal, craftBriefing, recordCraftRefusal } from "../src/craft-kit.ts";

const KIT = "/x/craft/scrolly/flow-map-route-and-origin-destination";
const REASON = "REFUSED — SDN has no English name in this beat";

function beat() {
  const beatDir = join(mkdtempSync(join(tmpdir(), "splash-carried-")), "beats", "1");
  mkdirSync(beatDir, { recursive: true });
  writeFileSync(join(beatDir, "beat.example.mjs"), "export default { title: 'x' };\n");
  writeFileSync(join(beatDir, "beat.mjs"), "export default { title: 'y' };\n");
  return beatDir;
}

describe("a refusal carried into the next session on the same kit", () => {
  it("should be returned while beat.mjs is unchanged", () => {
    const dir = beat();
    recordCraftRefusal(dir, KIT, REASON);
    expect(carriedRefusal(dir, KIT)).toBe(REASON);
  });
  it("should not be returned on another kit", () => {
    const dir = beat();
    recordCraftRefusal(dir, KIT, REASON);
    expect(carriedRefusal(dir, "/x/craft/scrolly/choropleth")).toBeUndefined();
  });
  it("should not be returned once beat.mjs has changed", () => {
    const dir = beat();
    recordCraftRefusal(dir, KIT, REASON);
    writeFileSync(join(dir, "beat.mjs"), "export default { title: 'z' };\n");
    utimesSync(join(dir, "beat.mjs"), new Date(), new Date(Date.now() + 5000));
    expect(carriedRefusal(dir, KIT)).toBeUndefined();
  });
  it("should turn the first message's call into an edit of the refused beat", () => {
    const dir = beat();
    const text = craftBriefing(dir, "1", {}, REASON);
    expect(text).toContain(`Your first call is edit_file of beats/1/beat.mjs`);
  });
  it("should name the refusal in the first message", () => {
    const dir = beat();
    expect(craftBriefing(dir, "1", {}, REASON)).toContain("SDN has no English name");
  });
});
