import { describe, expect, it } from "bun:test";
import { fillRows, keptRows } from "../craft/_shared/gesture-core.mjs";
import { selectRows } from "../craft/_shared/gesture-scrolly.mjs";

// sealed2-fr-korea-lowest run h (12B, Osaurus, 2026-11-24): a video of the lowest fertility rates marked Macao and seven
// others; the one row left room for was filled with the LARGEST of the rest, Somalia at 6.13, which crushed every bar,
// while Hong Kong and South Korea, the story's own subjects ranked beside Macao, were left out.
const ROWS = [
  ["Somalia", 6.132], ["Niger", 6.06], ["Chad", 5.94], ["Vatican", 1.0], ["China", 0.999], ["Ukraine", 0.977],
  ["Singapore", 0.943], ["Puerto Rico", 0.941], ["Taiwan", 0.87], ["Saint Barthelemy", 0.801], ["South Korea", 0.72],
  ["Hong Kong", 0.717], ["Macao", 0.662],
].map(([name, value]) => ({ name: name as string, value: value as number }));
const MARKED = ["Macao", "Saint Barthelemy", "Taiwan", "Puerto Rico", "Singapore", "Ukraine", "China", "Vatican"];

describe("the rows a frame fills beside the gesture rows", () => {
  it("should fill with the rows ranked next to the marked ones, not the largest", () => {
    expect(fillRows({ rows: ROWS, keep: new Set(MARKED), capacity: 10 }).map((r: { name: string }) => r.name).sort()).toEqual(["Hong Kong", "South Korea"]);
  });
  it("should still fill with the largest when no row is marked", () => {
    expect(fillRows({ rows: ROWS, keep: new Set(), capacity: 2 }).map((r: { name: string }) => r.name)).toEqual(["Somalia", "Niger"]);
  });
  it("should draw a scrolly's neighbours of its marked rows", () => {
    const { drawn } = selectRows({ rows: ROWS, gestures: [{ marks: MARKED }], capacity: 10 });
    expect(drawn.some((r: { name: string }) => r.name === "Somalia")).toBe(false);
  });
});

// sealed2-fr-korea-lowest run j (12B, Osaurus, 2026-11-25): the gestures marked Macao and the next seven; the frame held
// eight rows, so nothing was left to fill and Hong Kong and South Korea, two of the takeaway's three subjects, were
// never drawn ("The 8 lowest of 10 countries"). The takeaway's rows are kept like a gesture's.
describe("the takeaway's rows when the frame is short", () => {
  const ENTITIES = ["Macao", "Hong Kong", "South Korea"];
  it("should keep every takeaway row in a scrolly's drawn rows", () => {
    const { drawn } = selectRows({ rows: ROWS, gestures: [{ marks: MARKED }], entities: ENTITIES, capacity: 8 });
    expect(ENTITIES.every((e) => drawn.some((r: { name: string }) => r.name === e))).toBe(true);
  });
  it("should keep every takeaway row in the rows a video frame keeps", () => {
    expect([...keptRows({ gestures: [{ marks: MARKED }], entities: ENTITIES })]).toEqual(expect.arrayContaining(ENTITIES));
  });
});
