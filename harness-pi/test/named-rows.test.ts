import { describe, expect, it } from "bun:test";
import { join } from "node:path";
import { nameRows } from "../src/named-rows.mjs";

const table = () => nameRows({ columns: [{ name: "name" }, { name: "lat" }, { name: "map" }], rows: [["Kyiv", 50.4, "x"]] });

describe("a data.json row read by its column name", () => {
  it("should answer by name", () => {
    expect(table().rows[0].lat).toBe(50.4);
  });
  it("should still answer by index", () => {
    expect(table().rows[0][0]).toBe("Kyiv");
  });
  it("should serialise as the list data.json holds", () => {
    expect(JSON.stringify(table().rows[0])).toBe('["Kyiv",50.4,"x"]');
  });
  it("should keep a column named like an array method from shadowing it", () => {
    expect(typeof table().rows[0].map).toBe("function");
  });
  it("should write the cell when the beat sets a named field", () => {
    const t = table();
    t.rows[0].lat = 1;
    expect(t.rows[0][1]).toBe(1);
  });
  it("should apply to a beat's own JSON.parse once preloaded", () => {
    const out = Bun.spawnSync(
      ["bun", "--preload", join(import.meta.dirname, "..", "src", "named-rows-preload.mjs"), "-e", 'console.log(JSON.parse(\'{"columns":[{"name":"a"}],"rows":[[7]]}\').rows[0].a)'],
      { stdout: "pipe" },
    );
    expect(String(out.stdout).trim()).toBe("7");
  });
});
