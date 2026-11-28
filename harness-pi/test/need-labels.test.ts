import { describe, expect, it } from "bun:test";
import {
  dataLine,
  familiesOf,
  hintOf,
  openForReview,
  settledNeed,
  needPrompt,
  isValid,
  sftRows,
  splitOf,
} from "../eval/choice/need-labels.ts";
import { FAMILIES } from "../src/chart-choice.ts";

describe("need-pick labels", () => {
  it("should put a held-out story's dataset in dev", () => {
    expect(splitOf("gx-connected-scatter")).toBe("dev");
  });

  it("should split the same dataset the same way every time", () => {
    expect(splitOf("gx-bullet")).toBe(splitOf("gx-bullet"));
  });

  it("should keep about four in five datasets for training", () => {
    const slugs = Array.from({ length: 500 }, (_, i) => `story-${i}`);
    const train = slugs.filter((s) => splitOf(s) === "train").length;
    expect(train / slugs.length).toBeGreaterThan(0.7);
  });

  it("should count a quoted cell holding a comma as one value", () => {
    expect(dataLine('place,count\n"Paris, FR",3\nLyon,4\n')).toContain(
      "place (2 distinct",
    );
  });

  it("should place need 7 in both families that hold it", () => {
    expect(familiesOf(7)).toEqual([
      "change over time",
      "relationship between measures",
    ]);
  });

  it("should number the menu inside the family, not by the 20 needs", () => {
    expect(needPrompt("t", "d", "distribution")).toContain(
      "1. show the shape of a continuous distribution",
    );
  });
});

describe("need-pick SFT rows", () => {
  const row = (dataset: string, split: string, label: number) => ({ dataset, split, takeaway: "t", data: "d", family: "distribution", label });

  it("should leave dev rows out of training and validation", () => {
    const { train, valid } = sftRows([row("a", "dev", 1)]);
    expect(train.length + valid.length).toBe(0);
  });

  it("should answer with the in-family number, not the global need", () => {
    const { train, valid } = sftRows([row("a", "train", FAMILIES.distribution[1])]);
    expect(JSON.parse([...train, ...valid][0]).messages[1].content).toBe('{"pick":2}');
  });

  it("should drop a label outside the row's family", () => {
    const { train, valid } = sftRows([row("a", "train", 999)]);
    expect(train.length + valid.length).toBe(0);
  });

  // 2026-11-28: one dataset in five held 10 valid rows, too few to pick a checkpoint by, so the checkpoint was picked
  // on dev and dev stopped being held out. Valid is now big enough to pick on, and score reads the same rows.
  const datasets = Array.from({ length: 40 }, (_, i) => `ds-${i}`);
  it("should hold out about a quarter of the train datasets for checkpoint selection", () => {
    expect(datasets.filter(isValid).length).toBeGreaterThanOrEqual(9);
  });

  it("should put a held-out dataset's rows in valid", () => {
    const d = datasets.find(isValid)!;
    expect(sftRows([row(d, "train", FAMILIES.distribution[0])]).valid.length).toBe(1);
  });
});

// 2026-11-24: the 156 rows the votes did not settle were all decided `by: "26B"`, and the page hid every row already
// in review.jsonl, so Rémy's review page was empty. Only Rémy's decision closes a row; the 26B's is a shown hint.
describe("the review of unsettled rows", () => {
  const rows = [{ id: "a", review: true }, { id: "b", review: true }, { id: "c", review: false, label: 4 }];
  const decisions = [{ id: "a", need: 5, by: "26B" }, { id: "b", need: 5, by: "26B" }, { id: "b", need: 3 }];

  it("should keep a row the 26B alone decided open for Rémy", () => {
    expect(openForReview(rows, decisions).map((r: { id: string }) => r.id)).toEqual(["a"]);
  });

  it("should label a row with Rémy's decision over the 26B's", () => {
    expect(settledNeed("b", decisions)).toBe(3);
  });

  it("should keep the 26B's decision while Rémy has not ruled", () => {
    expect(settledNeed("a", decisions)).toBe(5);
  });

  it("should show the 26B's pick as a hint on an open row", () => {
    expect(hintOf("a", decisions)).toBe(5);
  });
});
