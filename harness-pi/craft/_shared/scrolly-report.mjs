/** What a passing scrolly render tells the model. The look names the LAST card: every gesture has arrived there, so it
 *  carries the whole picture, where card 1 may be one series still tracing in (sealed2-fr-france-italie, Qwen3.5-9B,
 *  2026-11-26: card 1 showed France alone, Qwen took the missing Italy for a defect and rewrote a passing beat). The
 *  other cards are not listed: each one's figures were checked against the readings before the page was built, and
 *  a listed card was a card opened, a minute a look. */
export function scrollyReport(shots, cards) {
  return [
    `screenshots (every card at 1600x900, card 1 at 375x812, JavaScript off): ${shots}`,
    `${cards.length} cards; the harness checked every card's figures against the readings.`,
    `look at: ${cards[cards.length - 1]}`,
    `that is the last card, with every gesture arrived: if it reads right, the beat is done — stop.`,
  ].join("\n");
}
