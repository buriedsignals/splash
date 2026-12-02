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

/** The script that composes this story's direction and writes DIRECTION.md (direction-candidates.ts). */
export function directionPrepScript(o: {
  repo: string;
  storyDir: string;
  typefaces: string[];
  takeaway: string;
  subject?: string;
}) {
  const lit = JSON.stringify;
  // The takeaway is the beat's headline-to-be; every register that sets prose must carry its glyphs.
  const words = o.takeaway;
  const textPerRegister = { display: words, body: words, annot: words };
  // The composer lives with the harness, which a run's staged root does not carry.
  return `import { composeStoryDirection, writeStoryDirection } from ${lit(join(import.meta.dirname, "direction-candidates.ts"))};
import { readPalette } from ${lit(join(o.repo, "shared/chart-beat/colour.mjs"))};
const p = readPalette(${lit(o.storyDir)}, { stopAt: ${lit(o.storyDir)} });
const typefaces = ${lit(o.typefaces)};
const result = composeStoryDirection({
  palette: { ground: p.ground, accent: p.accent, origin: p.origin },
  typefaces,
  subject: ${lit(o.subject ?? o.takeaway)},
  takeaway: ${lit(o.takeaway)},
  textPerRegister: ${lit(textPerRegister)},
});
writeStoryDirection(${lit(o.storyDir)}, result, typefaces);
`;
}
