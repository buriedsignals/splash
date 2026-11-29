import { describe, expect, it } from "bun:test";
import { rowsNamedIn } from "../craft/_shared/gesture-core.mjs";

// A takeaway naming "Papua New Guinea" also named the row "Guinea": Guinea (97.9) was kept in a window of the twelve
// lowest, drawn at its top and given the accent (sealed4-mo-fewest, Qwen3.5-9B, web, 2026-11-29). Reproduced here on
// synthetic rows; a shorter name read only inside a longer named row is not named.
const ROWS = [{ name: "Guinea" }, { name: "Papua New Guinea" }, { name: "Sudan" }, { name: "South Sudan" }, { name: "Niger" }];

describe("rowsNamedIn with one name nested in another", () => {
  it("should not name Guinea when the text names only Papua New Guinea", () => {
    expect(rowsNamedIn("Papua New Guinea had the fewest.", ROWS)).toEqual(["Papua New Guinea"]);
  });

  it("should not name Sudan when the text names only South Sudan", () => {
    expect(rowsNamedIn("South Sudan was second lowest.", ROWS)).toEqual(["South Sudan"]);
  });

  it("should name both when the text names each on its own", () => {
    expect(rowsNamedIn("Guinea stood far above Papua New Guinea.", ROWS)).toEqual(["Guinea", "Papua New Guinea"]);
  });
});
