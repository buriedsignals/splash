// Reads of the storyboard session the harness answers itself: what the file would be read for is done in code.
export const STORYBOARD_ANSWERED: { match: RegExp; reply: string }[] = [
  {
    match: /datawrapper/i,
    reply:
      'The harness already checked Datawrapper eligibility for this slot in code; there is nothing to read. Ask the journalist "Custom or Datawrapper?", end your turn, then record their answer with record_slot 1 producer (custom or datawrapper).',
  },
  {
    // 80 kB of tables, after which every turn of Qwen3.5-9B took four times as long (sealed6-gr-summer-maxima, 2026-12-10).
    match: /(^|\/)(type-survey|chart-choice)\.md$/,
    reply:
      "The harness holds this file and ranks the types for this story's data in code; there is nothing to read. Ask the journalist the next open question (medium, then format, then what the graphic must show); once those are recorded, show_candidates builds the menu. Another subject for record_subject is yours to name from source/profile.json.",
  },
];
