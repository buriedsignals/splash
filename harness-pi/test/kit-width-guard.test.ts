import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// sealed5-br-northeast-top rerun 2 (Gemma 12B, 2026-11-30): shared assertWithinFrame measures every <text> in the
// default family (Open Sans) and ignores its font-family. The kit wrapped the title in the newsroom's Source Serif 4,
// where its second line is 853px in an 856px column; the guard read 912px and refused the render in both kits, three
// times each. A kit's line width is the wider of its own font and the guard's, so a line it keeps passes the guard.
const CRAFT = join(import.meta.dir, "..", "craft");
const ALIGNED = "Math.max(measureText(text, sizeOf(r)), measureText(text, { ...sizeOf(r), fontFamily: undefined }))";

function kits(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "research" || name === "node_modules") return [];
    if (statSync(path).isDirectory()) return kits(path);
    return name.endsWith(".tsx") ? [path] : [];
  });
}

describe("kit line widths", () => {
  it("should measure every wrapped line against the frame guard's own family too", () => {
    const bare = kits(CRAFT).filter((f) => readFileSync(f, "utf8").replaceAll(ALIGNED, "").includes("measureText(text, sizeOf(r))"));
    expect(bare).toEqual([]);
  });
});
