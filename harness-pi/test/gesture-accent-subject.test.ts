// The accent goes on the storyboard's subject (plan U9, KTD10). sealed5-cc-indonesia-rise (12B and Qwen, 2026-11-29):
// the takeaway said "Indonesians … passing the world average", the subject was Indonesia, and the time family read the
// takeaway first — "Indonesians" names no series, "world" names World — so World carried the accent on every frame.
import { describe, expect, it } from "bun:test";
import {
  claimSeries,
  pictureOf,
  readPoints,
  timeModel,
  validateTime,
} from "../craft/_shared/gesture-family-time.mjs";
import { assertWebHasAControl } from "../craft/_shared/gesture-position-web.mjs";

const points = readPoints(
  [2000, 2014, 2024].flatMap((t, i) => [
    { series: "World", t, value: [50, 66, 74][i] },
    { series: "Indonesia", t, value: [6, 67, 90][i] },
  ]),
);
const model = timeModel({ variant: "line", points, lang: "en" });
const TAKEAWAY =
  "The share of Indonesians cooking mainly with clean fuels rose from 6 per cent in 2000 to 90 per cent in 2024, passing the world average in 2014.";
const accentOf = (
  claim: Record<string, string | undefined>,
  gestures: unknown[],
) => {
  const valid = validateTime({ gestures, model, format: "static", claim });
  return pictureOf(model, valid.gestures, { subject: valid.subject }).accent;
};

describe("the time family's accent", () => {
  it("should go on the storyboard's subject when the takeaway names the comparator first", () => {
    expect(
      accentOf({ takeaway: TAKEAWAY, subject: "Indonesia" }, [
        { do: "trace", mark: "World" },
        { do: "pull-back" },
      ]),
    ).toBe("Indonesia");
  });

  it("should ring World, not accent it, when the only highlight names World", () => {
    const claim = { takeaway: TAKEAWAY, subject: "Indonesia" };
    const valid = validateTime({
      gestures: [{ do: "highlight", mark: "World" }, { do: "pull-back" }],
      model,
      format: "static",
      claim,
    });
    const { accent, items } = pictureOf(model, valid.gestures, {
      subject: valid.subject,
    });
    expect([accent, items[0].ring]).toEqual(["Indonesia", ["World"]]);
  });

  it("should fall back to the series the takeaway names when the storyboard records no subject", () => {
    expect(claimSeries(model, { takeaway: TAKEAWAY }).subject).toBe("World");
  });

  it("should take, of a subject naming two series, the one the takeaway names first", () => {
    const claim = {
      takeaway: "Indonesia rose past the World average.",
      subject: "World and Indonesia",
    };
    expect(claimSeries(model, claim).subject).toBe("Indonesia");
  });

  it("should leave a recorded claim entity before the subject", () => {
    expect(
      claimSeries(model, {
        takeaway: TAKEAWAY,
        subject: "Indonesia",
        entity: "World",
      }).subject,
    ).toBe("World");
  });
});

describe("the position web page's suggested control", () => {
  it("should compare the storyboard's subject, not the row the takeaway names first", () => {
    const rows = [
      { name: "World", value: 74 },
      { name: "Indonesia", value: 90 },
      { name: "Brazil", value: 96 },
    ];
    let fix: { add?: { gesture: { marks: string[] } } } | undefined;
    try {
      assertWebHasAControl(
        [{ do: "highlight", mark: "Indonesia" }],
        { rows, spec: {} },
        {
          takeaway: "Above the world average, Indonesia reached 90%.",
          subject: "Indonesia",
        },
      );
    } catch (e) {
      fix = (e as { fix?: typeof fix }).fix;
    }
    expect(fix?.add?.gesture.marks[0]).toBe("Indonesia");
  });
});
