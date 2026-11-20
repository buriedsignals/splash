// The student as the family reader: the journalist's free answer to the family question, the seven families
// numbered, 0 for "names none". Same rows as family-probe.ts, so code and student are compared on equal inputs.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FAMILIES, FAMILY_QUESTION } from "../../src/chart-choice.ts";

const [model, file = "family-answers.json", out] = process.argv.slice(2);
const names = Object.keys(FAMILIES);
const rows: [string, string | null][] = JSON.parse(readFileSync(join(import.meta.dir, file), "utf8"));
async function ask(prompt: string) {
  const body: Record<string, unknown> = { model, messages: [{ role: "user", content: prompt }], max_tokens: 60, temperature: model.includes("qwen") ? 0.7 : 1, top_p: model.includes("qwen") ? 0.8 : 0.95 };
  if (model.includes("qwen")) body.chat_template_kwargs = { enable_thinking: false };
  const r = await fetch("http://127.0.0.1:1337/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = (await r.json()) as { choices?: { message: { content: string } }[] };
  return j.choices?.[0]?.message?.content ?? "";
}
let right = 0, wrong = 0, unread = 0;
const log: unknown[] = [];
for (const [answer, want] of rows) {
  const reply = await ask(
    `You asked the journalist: "${FAMILY_QUESTION}"\nThey answered: ${JSON.stringify(answer)}\n\nWhich does their answer name?\n${names.map((n, i) => `${i + 1}. ${n}`).join("\n")}\n0. none of these — their answer does not say\nAnswer only JSON: {"pick": <number>}`,
  );
  const pick = Number((reply.match(/"pick"\s*:\s*(\d+)/) ?? [])[1]);
  const got = pick >= 1 && pick <= names.length ? names[pick - 1] : null;
  if (got === want) right++;
  else if (got === null) { unread++; console.log(`UNREAD  ${JSON.stringify(answer)} (want ${want})`); }
  else { wrong++; console.log(`WRONG   ${JSON.stringify(answer)} → ${got} (want ${want})`); }
  log.push({ answer, want, got, reply });
}
console.log(`\n${model} on ${file}: ${rows.length} answers: ${right} right, ${wrong} wrong, ${unread} unread`);
if (out) writeFileSync(out, JSON.stringify(log, null, 1));
