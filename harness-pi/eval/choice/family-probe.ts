// How often familyFor reads a journalist's free answer to the family question right, wrong, or not at all.
// Wrong is the failure that matters: an unread answer re-asks the question, a wrong one builds the wrong menu.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { familyFor } from "../../src/chart-choice.ts";

const rows: [string, string | null][] = JSON.parse(readFileSync(join(import.meta.dir, process.argv[2] ?? "family-answers.json"), "utf8"));
let right = 0, wrong = 0, unread = 0;
for (const [answer, want] of rows) {
  const got = familyFor(answer) ?? null;
  if (got === want) right++;
  else if (got === null) { unread++; console.log(`UNREAD  ${JSON.stringify(answer)} (want ${want})`); }
  else { wrong++; console.log(`WRONG   ${JSON.stringify(answer)} → ${got} (want ${want})`); }
}
console.log(`\n${rows.length} answers: ${right} right, ${wrong} wrong, ${unread} unread`);
