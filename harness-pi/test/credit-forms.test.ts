// Rémy, 2026-12-09: a video credit may wrap to two or three lines rather than lose the journalist's words.
import { describe, expect, it } from "bun:test";
import { join } from "node:path";

const { creditForms } = await import(join(import.meta.dir, "..", "craft", "_shared", "credit-forms.mjs"));
// A line of the whole measure holds 60 characters.
const fake = ({ forms, maxLines, measure }: { forms: string[]; maxLines: number; measure: number }) => {
  const lines = Math.ceil(forms[0].length / (60 * measure));
  if (lines > maxLines) throw new Error("no form wraps");
  return { form: forms[0], lines: Array.from({ length: lines }), measure };
};
const full = "x".repeat(150);
const short = "y".repeat(40);

describe("a video credit's forms", () => {
  it("should keep the journalist's full credit, wrapped, ahead of a short form", () => {
    expect([...new Set(creditForms(fake, {}, [full, short]).map((c: { form: string }) => c.form))]).toEqual([full, short]);
  });
  it("should set a form that holds one line on one line only", () => {
    expect(creditForms(fake, {}, [short]).map((c: { lines: unknown[] }) => c.lines.length)).toEqual([1]);
  });
  it("should offer a wrapped form at two lines, then three, each at its narrowest measure", () => {
    expect(creditForms(fake, {}, ["x".repeat(100)]).map((c: { lines: unknown[]; measure: number }) => [c.lines.length, c.measure])).toEqual([[2, 0.9], [3, 0.6]]);
  });
  it("should drop a form longer than three lines", () => {
    expect(creditForms(fake, {}, ["z".repeat(200), short]).map((c: { form: string }) => c.form)).toEqual([short]);
  });
});
