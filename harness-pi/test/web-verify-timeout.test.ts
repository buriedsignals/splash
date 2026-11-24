import { describe, expect, it } from "bun:test";
import { unlistedRefusal } from "../craft/_shared/verify-failures.mjs";

// sealed2-fr-world-halved (12B, 2026-11-24): a 17,760-reading page made verify-web throw a Puppeteer ProtocolError
// with no failure listed, and the refusal said "fix the words in beat.mjs" — words had nothing to do with it.
const TIMEOUT = ["verify-web (chart-web): ^", "ProtocolError: Runtime.callFunctionOn timed out. Increase the 'protocolTimeout' setting", "      at new Callback (…)"];

describe("a verification that failed with no failure listed", () => {
  it("should send a timed-out check to fewer marks, not to the words", () => {
    expect(unlistedRefusal(TIMEOUT, 0)).toMatch(/too heavy.*fewer/);
  });
  it("should keep the words refusal for any other unlisted failure", () => {
    expect(unlistedRefusal(["something else broke"], 2)).toMatch(/fix the words/);
  });
});

describe("the scrolly's verification", () => {
  it("should name the scrolly when its check timed out", () => {
    expect(unlistedRefusal(TIMEOUT, 0, { kind: "scrolly" })).toMatch(/scrolly verification to check in time/);
  });
});
