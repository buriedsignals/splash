// The label pass (plan U8): seat, nudge within tolerance, leader line, or drop — never text on text.
import { describe, expect, it } from "bun:test";
import { layoutLabel } from "../craft/_shared/label-layout.mjs";
import { seatName } from "../craft/_shared/geo-label-clear.mjs";

type Box = { x0: number; x1: number; y0: number; y1: number };
const box = { x: 0, y: 0, width: 400, height: 300 };
const base = { x: 200, y: 100, r: 10, w: 40, fontSize: 16, box };
const clearOf = (b: Box, others: Box[]) =>
  others.every(
    (o) => b.x1 <= o.x0 || b.x0 >= o.x1 || b.y1 <= o.y0 || b.y0 >= o.y1,
  );
// The four ring seats a label of `base` takes, as layoutLabel draws them.
const seats = () => {
  const placed: Box[] = [];
  const first = layoutLabel({ ...base, placed });
  const all = [first.b];
  for (let i = 0; i < 3; i++) all.push(layoutLabel({ ...base, placed }).b);
  return all;
};

describe("layoutLabel", () => {
  it("should separate two labels whose boxes overlap 60% by a nudge within tolerance", () => {
    const [below, above, right, left] = seats();
    const width = below.x1 - below.x0;
    const blocker = {
      ...below,
      x0: below.x1 - width * 0.6,
      x1: below.x1 - width * 0.6 + width,
    };
    const placed: Box[] = [above, right, left, blocker];
    const out = layoutLabel({ ...base, placed: [...placed] });
    expect([
      out.kind,
      clearOf(out.b, placed),
      Math.abs(out.b.x0 - below.x0) <= 32,
    ]).toEqual(["nudged", true, true]);
  });

  it("should move a label with no free space within tolerance to a leader line", () => {
    // Labels all round the anchor, leaving one channel too narrow for this label below its ring.
    const placed: Box[] = [
      { x0: 120, x1: 198, y0: 50, y1: 160 },
      { x0: 202, x1: 280, y0: 50, y1: 160 },
      { x0: 198, x1: 202, y0: 50, y1: 88 },
    ];
    const out = layoutLabel({ ...base, placed: [...placed] });
    expect([out.kind, clearOf(out.b, placed), typeof out.leader?.x2]).toEqual([
      "leader",
      true,
      "number",
    ]);
  });

  it("should drop and log a label that cannot be placed", () => {
    const placed: Box[] = [{ x0: 0, x1: 400, y0: 0, y1: 300 }];
    const out = layoutLabel({ ...base, placed, name: "Amapá" });
    expect([out.kind, out.note?.includes("Amapá"), placed.length]).toEqual([
      "dropped",
      true,
      1,
    ]);
  });
});

describe("seatName", () => {
  it("should never hand back a seat that sits on a label already placed", () => {
    const placed: Box[] = [{ x0: 0, x1: 400, y0: 0, y1: 300 }];
    expect(seatName({ ...base, placed }).kind).toBe("dropped");
  });
});

// U18 (Oceania still): the seat sits east of Australia's middle, and the word was pushed out by the shape's LARGEST
// reach (west), so « AUS 90 % » printed in the sea 62 px past the east coast. Each side keeps its own reach.
describe("a name beside a shape that outlines itself", () => {
  const sides = { left: 120, right: 30, up: 40, down: 50 };
  const shape = { x: 200, y: 150, r: sides, w: 40, fontSize: 16, box };

  it("should sit just past the shape's own right edge, not its widest reach", () => {
    const placed: Box[] = [
      { x0: 0, x1: 400, y0: 150 + 50, y1: 300 },
      { x0: 0, x1: 400, y0: 0, y1: 150 - 40 },
    ];
    const out = layoutLabel({ ...shape, placed });
    expect(out.x).toBe(200 + 30 + 4);
  });

  it("should sit just below the shape's own bottom edge", () => {
    expect(layoutLabel({ ...shape, placed: [] }).y).toBe(150 + 50 + 16);
  });
});

describe("layoutLabel on a map", () => {
  const square = (x: number, y: number, side: number) => `M${x},${y}L${x + side},${y}L${x + side},${y + side}L${x},${y + side}Z`;
  const box = { x: 0, y: 0, width: 600, height: 600 };
  const label = { w: 100, fontSize: 16, box };
  it("should seat a name in its own place when the place holds it (Saudi Arabia was named on Yemen)", () => {
    const reach = { left: 100, right: 100, up: 100, down: 100 };
    const seat = layoutLabel({ ...label, x: 300, y: 200, r: reach, placed: [], own: square(200, 100, 200), others: [square(200, 300, 200)] });
    expect(seat.b.y0 > 100 && seat.b.y1 < 300).toBe(true);
  });
  it("should not leave a name on another place", () => {
    const seat = layoutLabel({ ...label, x: 300, y: 300, r: 10, placed: [], others: [square(0, 0, 290), square(0, 310, 290), square(310, 0, 290), square(310, 310, 290), square(150, 150, 300)] });
    expect(seat.kind).toBe("dropped");
  });
});
