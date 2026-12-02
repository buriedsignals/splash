// The run's one art direction, composed before craft from the newsroom's record: its palette, its
// typefaces, and the words each register will set (so a face that cannot set them is refused).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The newsroom's declared typefaces, most prominent first; [] when NEWSROOM.md names none. */
export function newsroomTypefaces(root: string): string[] {
  const path = join(root, "NEWSROOM.md");
  if (!existsSync(path)) return [];
  const front =
    readFileSync(path, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const line =
    front
      .match(/^typefaces:\s*(.*)$/m)?.[1]
      .trim()
      .replace(/^["']|["']$/g, "") ?? "";
  return line
    .split(",")
    .map((face) => face.trim())
    .filter(Boolean);
}

/** The script that composes and writes DIRECTION.md, then names every house face it refused. */
export function directionPrepScript(o: {
  repo: string;
  storyDir: string;
  typefaces: string[];
  takeaway: string;
}) {
  const lit = JSON.stringify;
  // The takeaway is the beat's headline-to-be; every register that sets prose must carry its glyphs.
  const words = o.takeaway;
  const textPerRegister = { display: words, body: words, annot: words };
  return `import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { composeRunDirection, writeRunDirection } from ${lit(join(o.repo, "shared/design-base/run-direction.mjs"))};
import { filedDirections } from ${lit(join(o.repo, "shared/design-base/index.mjs"))};
import { readPalette } from ${lit(join(o.repo, "shared/chart-beat/colour.mjs"))};
const p = readPalette(${lit(o.storyDir)}, { stopAt: ${lit(o.storyDir)} });
const typefaces = ${lit(o.typefaces)};
const { chosen } = composeRunDirection({
  newsroom: { ground: p.ground, accent: p.accent, origin: p.origin, ...(typefaces.length ? { typefaces } : {}) },
  filed: filedDirections(),
  subject: ${lit(o.takeaway)},
  textPerRegister: ${lit(textPerRegister)},
});
writeRunDirection(${lit(o.storyDir)}, chosen);
const used = chosen.typefaces?.used ?? [];
const refused = chosen.typefaces?.refused ?? [];
if (typefaces.length)
  appendFileSync(
    join(${lit(o.storyDir)}, "DIRECTION.md"),
    "\\n## Typefaces\\n\\nThe newsroom declares " + typefaces.join(", ") + ".\\n\\n" +
      used.map((u) => u.family + " — set in " + u.registers.join(", ") + ".\\n").join("") +
      refused.map((r) => r.family + " — refused: " + r.reason + ".\\n").join("") +
      typefaces.filter((f) => !used.some((u) => u.family === f) && !refused.some((r) => r.family === f))
        .map((f) => f + " — not needed: every register already holds an earlier face.\\n").join(""),
  );
`;
}
