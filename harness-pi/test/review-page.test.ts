import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderDigest } from "../../skills/deliver/scripts/output-review.mjs";
import {
  formFields,
  openReviewPage,
  type ReviewPage,
} from "../src/review-page.ts";

let beatDir: string;
let page: ReviewPage;

beforeEach(async () => {
  beatDir = join(mkdtempSync(join(tmpdir(), "review-page-")), "1-top");
  mkdirSync(join(beatDir, "renders"), { recursive: true });
  writeFileSync(join(beatDir, "renders", "still.png"), "png-bytes");
  page = await openReviewPage({ beatDir, review: "The bars are legible." });
});

afterEach(() => {
  page.close();
  rmSync(beatDir, { recursive: true, force: true });
});

const post = (fields: Record<string, string>) =>
  fetch(new URL("/decide", page.url), {
    method: "POST",
    body: new URLSearchParams(fields),
  });
const shown = async () => formFields(await (await fetch(page.url)).text());

describe("gate 3 review page", () => {
  it("should listen on the loopback address only", () => {
    expect(new URL(page.url).hostname).toBe("127.0.0.1");
  });

  it("should show each render", async () => {
    expect(await (await fetch(page.url)).text()).toContain(
      'src="/render/still.png"',
    );
  });

  it("should serve the render's bytes", async () => {
    expect(
      await (await fetch(new URL("/render/still.png", page.url))).text(),
    ).toBe("png-bytes");
  });

  it("should show the digest of what is approved", async () => {
    expect((await shown()).digest).toBe(renderDigest(beatDir));
  });

  it("should resolve an approval the page's nonce backs, with the digest approved", async () => {
    await post({ ...(await shown()), decision: "approve" });
    expect(await page.decision).toMatchObject({
      decision: "approve",
      digest: renderDigest(beatDir),
    });
  });

  it("should refuse an approval with no nonce", async () => {
    const { digest } = await shown();
    expect((await post({ digest, decision: "approve" })).status).toBe(403);
  });

  it("should refuse an approval with another nonce", async () => {
    const { digest } = await shown();
    expect(
      (await post({ digest, nonce: "0".repeat(32), decision: "approve" }))
        .status,
    ).toBe(403);
  });

  it("should refuse a nonce used once already", async () => {
    const fields = await shown();
    await post({ ...fields, decision: "revise", notes: "Bigger labels." });
    expect((await post({ ...fields, decision: "approve" })).status).toBe(403);
  });

  it("should refuse an approval of a render that changed after the page showed it", async () => {
    const fields = await shown();
    writeFileSync(join(beatDir, "renders", "still.png"), "other-bytes");
    expect((await post({ ...fields, decision: "approve" })).status).toBe(409);
  });

  it("should resolve a request for changes with the journalist's notes", async () => {
    await post({
      ...(await shown()),
      decision: "revise",
      notes: "Bigger labels.",
    });
    expect(await page.decision).toMatchObject({
      decision: "revise",
      notes: "Bigger labels.",
    });
  });

  it("should refuse a render path outside renders/", async () => {
    expect(
      (await fetch(new URL("/render/..%2F..%2Fsecret", page.url))).status,
    ).toBe(404);
  });
});

describe("the sheet's journalist at gate 3", () => {
  it("should approve through the page's form when its sheet approves", async () => {
    const { scriptedJournalist } = await import("../src/journalist.ts");
    await scriptedJournalist({ approval: "Yes, approved." }).review!(page.url);
    expect((await page.decision).decision).toBe("approve");
  });

  it("should ask for changes with its sheet's words when its sheet does not approve", async () => {
    const { scriptedJournalist } = await import("../src/journalist.ts");
    await scriptedJournalist({ approval: "Not yet: the labels are too small." }).review!(page.url);
    expect(await page.decision).toMatchObject({ decision: "revise", notes: "Not yet: the labels are too small." });
  });
});
