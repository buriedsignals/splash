// Gate 3 is the journalist's (realignment plan 1.5, Tom REMI §1): the beat is approved on a page that shows its
// renders, the digest of exactly those files, and a one-time nonce. An approval no nonce backs is refused, and so is
// one whose renders changed after the page showed them. The page listens on the loopback address only; it replaces
// a regex on whatever answer was typed at the terminal.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { renderDigest } from "../../skills/deliver/scripts/output-review.mjs";

export interface ReviewDecision {
  decision: "approve" | "revise";
  notes: string;
  digest: string;
}

export interface ReviewPage {
  url: string;
  digest: string;
  decision: Promise<ReviewDecision>;
  close(): void;
}

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".html": "text/html; charset=utf-8",
};

const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );

/** The hidden fields a review page's form carries. */
export function formFields(html: string): { nonce: string; digest: string } {
  const field = (name: string) =>
    html.match(new RegExp(`name="${name}" value="([^"]*)"`))?.[1] ?? "";
  return { nonce: field("nonce"), digest: field("digest") };
}

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function page(
  files: string[],
  review: string,
  digest: string,
  nonce: string,
): string {
  const shown = files
    .map((f) => {
      const src = `/render/${encodeURIComponent(f)}`;
      const ext = extname(f).toLowerCase();
      if (ext === ".mp4" || ext === ".webm")
        return `<figure><video src="${src}" controls></video><figcaption>${escape(f)}</figcaption></figure>`;
      if (ext === ".html")
        return `<figure><iframe src="${src}" title="${escape(f)}"></iframe><figcaption>${escape(f)}</figcaption></figure>`;
      if (TYPES[ext]?.startsWith("image/"))
        return `<figure><img src="${src}" alt="${escape(f)}"><figcaption>${escape(f)}</figcaption></figure>`;
      return `<p><a href="${src}">${escape(f)}</a></p>`;
    })
    .join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gate 3 review</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:1100px;margin:0 auto;padding:16px;background:#fafaf7;color:#1a1a1a}
img,video,iframe{max-width:100%;border:1px solid #ccc;background:#fff}iframe{width:100%;height:70vh}
pre{white-space:pre-wrap;background:#fff;border:1px solid #ddd;padding:12px}textarea{width:100%;min-height:6em}
button{font:inherit;padding:8px 16px;margin-right:8px}code{word-break:break-all}</style></head><body>
<h1>Do you approve this visual for delivery?</h1>
${shown}
<h2>The designer's review</h2><pre>${escape(review)}</pre>
<p>What you approve: the files above, digest <code>${digest}</code>.</p>
<form method="post" action="/decide">
<input type="hidden" name="nonce" value="${nonce}"><input type="hidden" name="digest" value="${digest}">
<label>Notes (what to change, if anything)<br><textarea name="notes"></textarea></label><br>
<button name="decision" value="approve">Approve</button><button name="decision" value="revise">Ask for changes</button>
</form></body></html>`;
}

export async function openReviewPage({
  beatDir,
  review,
}: {
  beatDir: string;
  review: string;
}): Promise<ReviewPage> {
  const rendersDir = join(beatDir, "renders");
  const files = existsSync(rendersDir)
    ? readdirSync(rendersDir)
        .filter((f) => !f.startsWith("."))
        .sort()
    : [];
  const digest = renderDigest(beatDir);
  let nonce: string | undefined = randomBytes(16).toString("hex");
  const html = page(files, review, digest, nonce);
  let resolve!: (d: ReviewDecision) => void;
  const decision = new Promise<ReviewDecision>((r) => (resolve = r));
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      if (req.method === "GET" && url.pathname === "/")
        return new Response(html, {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      if (req.method === "GET" && url.pathname.startsWith("/render/")) {
        const name = decodeURIComponent(url.pathname.slice("/render/".length));
        if (!files.includes(name))
          return new Response("not found", { status: 404 });
        return new Response(readFileSync(join(rendersDir, name)), {
          headers: {
            "content-type":
              TYPES[extname(name).toLowerCase()] ?? "application/octet-stream",
          },
        });
      }
      if (req.method === "POST" && url.pathname === "/decide") {
        const form = await req.formData();
        const given = String(form.get("nonce") ?? "");
        if (!nonce || !sameSecret(given, nonce))
          return new Response(
            "This approval is not backed by the page's nonce.",
            { status: 403 },
          );
        nonce = undefined;
        const choice =
          form.get("decision") === "approve" ? "approve" : "revise";
        const notes = String(form.get("notes") ?? "").trim();
        if (
          choice === "approve" &&
          (form.get("digest") !== digest || renderDigest(beatDir) !== digest)
        )
          return new Response(
            "The renders changed after this page showed them; nothing was approved.",
            { status: 409 },
          );
        resolve({ decision: choice, notes, digest });
        return new Response(
          choice === "approve"
            ? "Approved. You can close this page."
            : "Your notes were sent. You can close this page.",
          { headers: { "content-type": "text/plain; charset=utf-8" } },
        );
      }
      return new Response("not found", { status: 404 });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}/`,
    digest,
    decision,
    close: () => server.stop(true),
  };
}
