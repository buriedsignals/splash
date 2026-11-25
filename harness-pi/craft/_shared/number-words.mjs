// Counts a takeaway writes as words ("Six countries…", "trois pays…"), in the languages the harness writes in.
export const NUMBER_WORDS = Object.fromEntries(
  [
    "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
    "un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt",
  ].flatMap((list) => list.split(" ").map((w, i) => [w, i + 1])),
);

/** The counts a text writes as words, in reading order ("un"/"one" left out: an article, not a count). */
export function countWordsIn(text) {
  return (String(text ?? "").toLowerCase().match(/[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*/g) ?? []).map((w) => NUMBER_WORDS[w]).filter((n) => n > 1);
}
