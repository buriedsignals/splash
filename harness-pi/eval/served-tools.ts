// Dump every tool definition the current harness can serve (name, description, parameters), for
// training/dataset/validate.py: a training row built under a tool schema the harness no longer serves would
// teach a tool the student will never see (Tom, REMI §8: rows match the served prompt and tools).
// Usage: bun eval/served-tools.ts > ../training/served-tools.json
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deliverTools } from "../src/tools/deliver.ts";
import { fsTools, beatTools } from "../src/tools/fs.ts";
import { gestureTools } from "../src/tools/gestures.ts";
import { lookTool } from "../src/tools/look.ts";
import { paletteTools } from "../src/tools/palette.ts";
import { reviewTools } from "../src/tools/review.ts";
import { runTools } from "../src/tools/run.ts";
import { storyboardTools } from "../src/tools/storyboard.ts";

const root = mkdtempSync(join(tmpdir(), "served-tools-"));
const bases = { root, storyDir: join(root, "stories", "x") };
const dialogue = { lastJournalist: "", lastProposal: "" };
const groups: unknown[] = [
  fsTools(bases),
  // The storyboard session reads only skills/ and shared/, and read_file and list_dir name where they read.
  fsTools({ ...bases, readBases: ["skills", "shared"] }),
  runTools(bases),
  beatTools(bases, "1"),
  lookTool(bases),
  reviewTools(bases),
  storyboardTools(bases, dialogue),
  paletteTools(bases, { answered: false, asked: false }),
  deliverTools(bases, dialogue),
  gestureTools(bases, { beat: "1", format: "static", gestures: ["highlight"] }),
];

const seen = new Map<string, unknown>();
const walk = (v: unknown): void => {
  if (!v || typeof v !== "object") return;
  const t = v as { name?: unknown; parameters?: unknown; execute?: unknown };
  if (typeof t.name === "string" && t.parameters && typeof t.execute === "function") {
    const def = JSON.parse(JSON.stringify({ name: t.name, description: (t as { description?: string }).description ?? "", parameters: t.parameters }));
    seen.set(JSON.stringify(def), def);
    return;
  }
  for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x);
};
groups.forEach(walk);
console.log(JSON.stringify([...seen.values()], null, 1));
