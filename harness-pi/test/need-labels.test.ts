import { describe, expect, it } from "bun:test";
import {
  dataLine,
  familiesOf,
  needPrompt,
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
});
