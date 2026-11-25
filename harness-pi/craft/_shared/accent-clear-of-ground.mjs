// A map's water is the filed blue, never the beat's choice; a newsroom whose brand colour shares that hue
// would have every map refused. The newsroom recorded further accents for exactly this: the first one the
// plate's guard accepts carries the beat, and the run says which colour it set aside and why.
/** The house accents recorded in the PALETTE.md this beat reaches (via the kit's own `readPalette`), brand colour first; none when there is none. */
export function houseAccentsAt(dir, readPalette) {
  try {
    return readPalette(dir).accents ?? [];
  } catch {
    return [];
  }
}

/** `check(direction)` returns the guard's problems. Returns the direction to draw, its problems, and a note when the accent was changed. */
export function accentClearOfGround(direction, accents, check) {
  const problems = check(direction);
  if (!problems.length) return { direction, problems, note: null };
  for (const accent of accents) {
    if (accent.toUpperCase() === direction.accent.toUpperCase()) continue;
    const candidate = { ...direction, accent };
    if (!check(candidate).length) {
      return {
        direction: candidate,
        problems: [],
        note: `accent ${direction.accent} set aside for the newsroom's recorded ${accent}: ${problems.join("; ")}`,
      };
    }
  }
  return { direction, problems, note: null };
}
