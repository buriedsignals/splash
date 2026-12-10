import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pressDataJson } from "../src/press-data.ts";

const dir = mkdtempSync(join(tmpdir(), "press-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = join(dir, "data.json");
writeFileSync(file, JSON.stringify({ columns: [{ name: "coa_name" }, { name: "coa_iso" }], rows: [["Netherlands (Kingdom of the)", "NLD"], ["Netherlands (Kingdom of the)", "NLD"]] }));
const renamed = pressDataJson(file);
describe("the analyst's data.json", () => {
  it("should be written back with the press name", () => {
    expect(JSON.parse(readFileSync(file, "utf8")).rows[1][0]).toBe("Netherlands");
  });
  it("should report each rename once", () => {
    expect(renamed).toEqual([["Netherlands (Kingdom of the)", "Netherlands"]]);
  });
  it("should be pressed by the driver after the analyst builds it", () => {
    expect(readFileSync(join(import.meta.dirname, "../src/driver.ts"), "utf8")).toMatch(/pressDataJson\(join\(o\.storyDir, "beats", String\(slot\.id\), "data\.json"\)\)/);
  });
});
