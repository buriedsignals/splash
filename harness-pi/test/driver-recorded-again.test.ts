import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recordedAgain } from "../src/driver.ts";

describe("recordedAgain", () => {
  it("should let the turn through when STORYBOARD.md is not written yet", () => {
    const dir = mkdtempSync(join(tmpdir(), "recorded-again-"));
    expect(recordedAgain(dir, "In this data, who is the subject of your piece?")).toBeUndefined();
  });

  it("should answer a question about a field STORYBOARD.md records", () => {
    const dir = mkdtempSync(join(tmpdir(), "recorded-again-"));
    writeFileSync(join(dir, "STORYBOARD.md"), '---\nsubject: "Gamma"\n---\n');
    expect(recordedAgain(dir, "In this data, who is the subject of your piece?")).toMatch(/subject is already recorded: "Gamma"/);
  });
});
