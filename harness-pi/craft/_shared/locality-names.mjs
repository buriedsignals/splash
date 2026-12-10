// The towns of a story in its language: a Greek page printed "Kalamata" and "Corfu", the data's English names, under a
// title that says Καλαμάτα (sealed6-gr-summer-maxima, 2026-12-11). Countries are country-names.mjs's.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { placeNamesOf } from "./country-names.mjs";

/** Page languages with another alphabet: a town left in Latin letters there is a name left untranslated. */
const OTHER_ALPHABET = new Set(["el"]);
const fold = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

let byName;
function townsCalled(name) {
  if (!byName) {
    byName = new Map();
    for (const t of JSON.parse(readFileSync(join(import.meta.dirname, "place-names.json"), "utf8")).places)
      for (const key of new Set([fold(t[0]), fold(t[3].en ?? t[0])])) byName.set(key, [...(byName.get(key) ?? []), t]);
  }
  return byName.get(fold(name)) ?? [];
}

const GREEK = { ου: "u", αι: "e", ει: "i", οι: "i", ευ: "ef", αυ: "af", μπ: "b", ντ: "d", γκ: "g", γγ: "g", α: "a", β: "v", γ: "g", δ: "d", ε: "e", ζ: "z", η: "i", θ: "t", ι: "i", κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "i", φ: "f", χ: "h", ψ: "ps", ω: "o" };
/** How a name sounds, whichever alphabet writes it: "Hellinikon" and "Ελληνικό" are both "eliniko". */
const sound = (name) =>
  fold(name)
    .replace(/ου|αι|ει|οι|ευ|αυ|μπ|ντ|γκ|γγ|[α-ω]/g, (c) => GREEK[c] ?? c)
    .replace(/ph/g, "f").replace(/th/g, "t").replace(/ch/g, "h").replace(/ou/g, "u").replace(/c/g, "k").replace(/y/g, "i")
    .replace(/(.)\1/g, "$1")
    .replace(/^h/, "")
    .replace(/[ns]$/, "");

/**
 * Each town of `names` as the story's language says it: a Map of the names that change, undefined when none does or
 * when the names are not towns. `story` is the journalist's text, which names a place no gazetteer holds.
 */
export function localitiesIn(names, language, story = "") {
  const lang = String(language ?? "").toLowerCase().slice(0, 2);
  if (!lang || lang === "en" || !names.length || names.some((n) => placeNamesOf(n).length)) return undefined;
  const parts = names.map((n) => n.match(/^(.*?)\s*(?:\(([^()]*)\))?$/u)).map((m) => ({ base: m[1], aside: m[2] }));
  const found = parts.map((p) => townsCalled(p.base));
  // A name several towns carry ("Athens") is the one in the country of the others, else the largest.
  const votes = new Map();
  for (const towns of found) for (const c of new Set(towns.map((t) => t[4]))) votes.set(c, (votes.get(c) ?? 0) + 1);
  const pick = (towns) => [...towns].sort((a, b) => (votes.get(b[4]) ?? 0) - (votes.get(a[4]) ?? 0) || b[5] - a[5])[0];
  const other = OTHER_ALPHABET.has(lang);
  if (!other && (names.length < 2 || found.filter((t) => t.length).length < names.length / 2)) return undefined;
  const words = other ? [...new Set(String(story).match(/\p{Lu}\p{L}{3,}/gu) ?? [])].filter((w) => /\p{Script=Greek}/u.test(w)) : [];
  const said = (name) => {
    const town = pick(townsCalled(name));
    return town?.[3][lang] ?? (other ? words.find((w) => sound(w) === sound(name)) : undefined);
  };
  const out = parts.map(({ base, aside }, i) => {
    const town = said(base);
    if (!town) return other ? undefined : names[i];
    // "(Makedonia airport)" has no Greek here: the town alone, while it still tells the rows apart.
    const beside = aside && (said(aside) ?? (other ? undefined : aside));
    return beside ? `${town} (${beside})` : town;
  });
  if (out.some((n) => n === undefined) || new Set(out).size !== names.length) return undefined;
  const changed = names.map((n, i) => [n, out[i]]).filter(([a, b]) => a !== b);
  return changed.length ? new Map(changed) : undefined;
}
