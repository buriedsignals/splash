// The run's direction, composed for THIS story. PALETTE.md is the authority on colour: when it
// records the newsroom's own pair, the house leads (shared/design-base's own path); when it records
// a subject convention or the journalist's own pair, that pair travels WHOLE — the newsroom's ground
// kept, the convention's accent kept — instead of being re-set on a filed direction's ground.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { composeDirections as composeDirectionsJs } from "../../shared/design-base/compose.mjs";
import { filedDirections } from "../../shared/design-base/index.mjs";
import { writeRunDirection } from "../../shared/design-base/run-direction.mjs";
import { matchConvention } from "../../skills/palette/scripts/palette.mjs";

const FROM_THE_NEWSROOM = "the newsroom";

// compose.mjs's JSDoc types its first parameter as the newsroom record alone; the call takes the
// whole argument object.
type Composed = { offered: any[]; refused: Array<{ id: string; problems?: string[] }> };
const composeDirections = composeDirectionsJs as unknown as (args: Record<string, unknown>) => Composed;

export interface StoryPalette {
  ground: string;
  accent: string;
  origin?: string;
}

export function composeStoryDirection(o: {
  palette: StoryPalette;
  typefaces?: string[];
  subject?: string;
  takeaway?: string;
  textPerRegister?: Record<string, string>;
}) {
  const origin = o.palette.origin ?? "newsroom";
  const house = origin === "newsroom";
  const convention =
    origin === "subject" ? matchConvention(o.subject ?? "") : null;
  const newsroom = {
    ground: o.palette.ground,
    accent: o.palette.accent,
    origin,
    ...(o.typefaces?.length ? { typefaces: o.typefaces } : {}),
  };
  const recorded = {
    from: origin === "subject" ? "the subject convention" : "PALETTE.md",
    ground: o.palette.ground,
    accent: o.palette.accent,
    groundSource: "newsroom",
    accentSource: origin,
    whole: true,
  };
  const { offered, refused } = composeDirections({
    newsroom,
    filed: filedDirections(),
    ...(house ? {} : { palettes: [recorded] }),
    textPerRegister: o.textPerRegister ?? {},
  });
  if (offered.length === 0)
    throw new Error(
      "no art direction holds up for this story: " +
        refused
          .map(
            (r: { id: string; problems?: string[] }) =>
              `${r.id} — ${(r.problems ?? []).join("; ")}`,
          )
          .join(" / ") +
        ". Change the palette in PALETTE.md or the faces in NEWSROOM.md, then run again.",
    );
  const candidate =
    offered.find(
      (c: { palette?: { from?: string } }) =>
        c.palette?.from === FROM_THE_NEWSROOM,
    ) ?? offered[0];
  const why = house
    ? `The accent is the newsroom's own (${o.palette.accent}): the story's subject carries no convention a reader already holds.`
    : convention
      ? `The accent is the ${convention.label} convention (${o.palette.accent}), which a reader already holds, so it comes before the house accent. The ground stays the newsroom's (${o.palette.ground}).`
      : `The accent and ground are the pair PALETTE.md records (origin: ${origin}): ${o.palette.accent} on ${o.palette.ground}.`;
  const chosen = {
    ...candidate,
    name: candidate.id,
    origin:
      (house ? "NEWSROOM.md" : `the ${recorded.from} palette`) +
      (o.takeaway ? ` + ${o.takeaway}` : "") +
      ` (palette origin: ${origin})`,
  };
  return { chosen, why, house, offered, refused };
}

/** DIRECTION.md, plus what the engine's record leaves out: which colour won and why, and every house face's fate. */
export function writeStoryDirection(
  storyDir: string,
  result: ReturnType<typeof composeStoryDirection>,
  typefaces: string[] = [],
) {
  writeRunDirection(storyDir, result.chosen);
  const path = join(storyDir, "DIRECTION.md");
  // A pair PALETTE.md records was chosen by the journalist, never measured off a reference.
  if (!result.house)
    writeFileSync(
      path,
      readFileSync(path, "utf8")
        .replace("- groundSource: measured", "- groundSource: chosen")
        .replace("- accentSource: measured", "- accentSource: chosen"),
    );
  let tail = `\n## Colour\n\n${result.why}\n`;
  if (typefaces.length) {
    const used: Array<{ family: string; registers: string[] }> =
      result.chosen.typefaces?.used ?? [];
    const refused: Array<{ family: string; reason: string }> =
      result.chosen.typefaces?.refused ?? [];
    tail +=
      `\n## Typefaces\n\nThe newsroom declares ${typefaces.join(", ")}.\n\n` +
      used
        .map((u) => `${u.family} — set in ${u.registers.join(", ")}.\n`)
        .join("") +
      refused.map((r) => `${r.family} — refused: ${r.reason}.\n`).join("") +
      typefaces
        .filter(
          (f) =>
            !used.some((u) => u.family === f) &&
            !refused.some((r) => r.family === f),
        )
        .map(
          (f) =>
            `${f} — not needed: every register already holds an earlier face.\n`,
        )
        .join("");
  }
  appendFileSync(path, tail);
}
