// sealed6-ca-interprovincial-flow rerun (Qwen3.5-9B, 2026-12-10): Prince Edward Island's leader ran straight up
// through « Nova Scotia 11k ». The boxes and seats are the delivered frame's.
import { describe, expect, it } from "bun:test";
import { leadersCross } from "../craft/video/flow-map-route-and-origin-destination/leader-cross.mjs";

const nsSeat = { x: 1662, y: 704 };
const ns = { x: 1555, y: 742, width: 225, height: 38 };
const peiSeat = { x: 1665, y: 722 };
describe("two names and their leaders", () => {
  it("should cross when the farther name's leader runs through the nearer name", () => {
    expect(leadersCross(peiSeat, { x: 1490, y: 797, width: 340, height: 40 }, nsSeat, ns)).toBe(true);
  });
  it("should not cross when the farther name stands clear beside", () => {
    expect(leadersCross(peiSeat, { x: 1700, y: 690, width: 200, height: 40 }, nsSeat, ns)).toBe(false);
  });
});

import { elbowLeader, segmentHitsBox } from "../craft/video/flow-map-route-and-origin-destination/leader-cross.mjs";
describe("a leader that a name stands in the way of", () => {
  const pei = { x: 1477, y: 794, width: 369, height: 45 };
  const path = elbowLeader(peiSeat, pei, [ns])!;
  it("should bend around the name", () => {
    expect([0, 1].some((i) => segmentHitsBox([path[i], path[i + 1]], ns))).toBe(false);
  });
  it("should end on its own name", () => {
    expect(path.at(-1)!.x >= pei.x && path.at(-1)!.x <= pei.x + pei.width).toBe(true);
  });
  it("should stay straight when nothing is in the way", () => {
    expect(elbowLeader(peiSeat, { x: 1700, y: 690, width: 200, height: 40 }, [ns])).toBeNull();
  });
});
