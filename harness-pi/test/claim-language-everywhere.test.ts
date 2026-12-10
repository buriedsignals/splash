// sealed6-pl-mix-change (qwen3.5-9b, 2026-12-10): the video waterfall printed "−43.2 TWh" on a Polish plate. Its kit
// built the claim without `language`, so placeholders fell back to the English decimal point; 43 kits did the same.
// A note's decimal mark follows the takeaway's own, and every kit's claim carries the story's language.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";
import { join } from "node:path";
import { bindPlaceholders } from "../craft/_shared/gesture-core.mjs";

const TAKEAWAY = "W latach 2015–2025 produkcja z węgla spadła o 43,2 TWh, ze 130,5 do 87,3 TWh.";

describe("a placeholder's decimal mark", () => {
  it("should follow the takeaway's own when the claim names no language", () => {
    const [g] = bindPlaceholders([{ do: "name", mark: "Coal", note: "{value:Coal} TWh" }], [{ name: "Coal", value: -43.186 }], { takeaway: TAKEAWAY });
    expect(g.note).toBe("−43,2 TWh");
  });
});

describe("every kit's claim", () => {
  it("should carry the story's language", () => {
    const root = join(import.meta.dir, "../craft");
    const missing: string[] = [];
    for (const f of new Glob("**/*.mjs").scanSync(root)) {
      const s = readFileSync(join(root, f), "utf8");
      for (const m of s.matchAll(/const claim = \{/g)) {
        let i = m.index! + m[0].length;
        let depth = 1;
        while (depth && i < s.length) depth += s[i] === "{" ? 1 : s[i++] === "}" ? -1 : 0, depth && i++;
        const block = s.slice(m.index, i);
        if (block.includes("takeaway") && !block.includes("language")) missing.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
