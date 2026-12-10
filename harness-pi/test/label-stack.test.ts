// sealed6-pl-mix-change rerun (qwen3.5-9b, 2026-12-10): solar made 0.06 TWh of Poland's 2015 total; the waterfall video
// refused « Słońce » "is taller than its member in 2015 — shorten the member names" three times, a fix no name could
// meet. Names beside a stack are spread apart just enough to clear each other, in the stack's order.
import { describe, expect, it } from "bun:test";
import { stackLabels } from "../craft/_shared/label-stack.mjs";

describe("labels beside a stack", () => {
  it("should leave labels that already clear each other where they are", () => {
    expect(stackLabels([100, 200, 300], 30, 0, 1000)).toEqual([100, 200, 300]);
  });
  it("should spread labels that collide to one label height apart", () => {
    const ys = stackLabels([100, 101, 300], 30, 0, 1000);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(30);
  });
  it("should keep their order", () => {
    const ys = stackLabels([500, 500, 500], 30, 0, 1000);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });
  it("should stay within the bounds it is given", () => {
    const ys = stackLabels([990, 995, 999], 30, 0, 1000);
    expect([ys[2] - ys[0] >= 60, Math.max(...ys) <= 1000]).toEqual([true, true]);
  });
});
