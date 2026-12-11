// A closed answer (a format, a size, a medium, a producer, a yes or a no) read in the journalist's own language. Every
// reader was English and French only until sealed6 asked in Polish and Greek: "Wideo." was refused as no format, and the
// model's "video" as a rewording of it (sealed6-pl-mix-change, 12B, 2026-12-02).

/** Lower case, accents and Polish ł/ß spelled out, so "Wideo", "Vidéo" and "Βίντεο" are read by their letters. */
export function foldWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

// Word stems a journalist answers with, per code. A word answers a code when it starts with one of its stems.
const LEXICON: Record<string, Record<string, string[]>> = {
  format: {
    scrolly: ["scroll"],
    video: [
      "video",
      "wideo",
      "βιντεο",
      "film",
      "animat",
      "animac",
      "motion",
      "κινουμεν",
    ],
    web: [
      "web",
      "interact",
      "interakt",
      "interatt",
      "interativ",
      "online",
      "page",
      "html",
      "διαδραστ",
      "strona",
      "sito",
    ],
    static: [
      "static",
      "statisch",
      "statico",
      "statica",
      "estatic",
      "statyczn",
      "στατικ",
      "still",
      "image",
      "png",
      "print",
      "picture",
      "imprim",
      "druk",
    ],
  },
  size: {
    landscape: [
      "landscape",
      "paysage",
      "horizontal",
      "quer",
      "apaisad",
      "orizzontal",
      "poziom",
      "οριζοντι",
      "liggend",
      "wide",
    ],
    portrait: [
      "portrait",
      "vertical",
      "verticale",
      "hochformat",
      "retrato",
      "pionow",
      "κατακορυφ",
      "πορτρετ",
      "staand",
      "tall",
    ],
    square: [
      "square",
      "carre",
      "quadrat",
      "cuadrad",
      "kwadrat",
      "τετραγων",
      "vierkant",
    ],
  },
  medium: {
    chart: [
      "chart",
      "graph",
      "diagramm",
      "grafik",
      "grafic",
      "wykres",
      "γραφημα",
      "διαγραμμα",
      "grafiek",
    ],
    map: ["map", "carte", "karte", "mapa", "mappa", "kaart", "χαρτη"],
    image: [
      "image",
      "photo",
      "foto",
      "picture",
      "bild",
      "imagen",
      "immagine",
      "zdjec",
      "εικον",
      "φωτογραφ",
    ],
  },
  producer: {
    custom: [
      "custom",
      "mesure",
      "miare",
      "miar",
      "παραγγελ",
      "medida",
      "misura",
      "massgeschneid",
      "bespoke",
      "personnalis",
      "eigen",
    ],
    datawrapper: ["datawrapper"],
  },
};

/** The one code a closed field's answer names; undefined when it names none, or more than one. */
export function closedCode(field: string, answer: string): string | undefined {
  const lexicon = LEXICON[field];
  if (!lexicon) return undefined;
  const words = foldWords(answer);
  const hits = Object.keys(lexicon).filter((code) =>
    words.some((w) => lexicon[code]!.some((stem) => w.startsWith(stem))),
  );
  return hits.length === 1 ? hits[0] : undefined;
}

/** A language by its names in the page's nine languages, as foldWords reads them. */
const LANGUAGE_STEMS: Record<string, string[]> = {
  en: ["english", "anglais", "englisch", "ingles", "angielsk", "αγγλικ", "engels"],
  fr: ["french", "francais", "franzos", "frances", "francusk", "γαλλικ", "frans"],
  de: ["german", "deutsch", "allemand", "alem", "tedesc", "niemieck", "γερμανικ", "duits"],
  es: ["spanish", "spanisch", "espanol", "espagnol", "espanhol", "spagnol", "castellan", "hiszpansk", "ισπανικ", "spaans"],
  it: ["italia", "italie", "wlosk", "ιταλικ"],
  pt: ["portug", "πορτογαλικ"],
  nl: ["dutch", "nederland", "neerland", "niederland", "holland", "oland", "holend", "ολλανδικ"],
  pl: ["polish", "polsk", "polnisch", "polon", "polac", "πολωνικ", "pools"],
  el: ["greek", "grec", "greck", "griech", "grieg", "greg", "grieks", "ελληνικ"],
  ar: ["arab", "العرب", "عرب", "αραβικ"],
};

/** The one language an answer names, in any of the page's languages; undefined when it names none, or more than one. */
export function languageNamed(answer: string): string | undefined {
  const words = foldWords(answer);
  const hits = Object.keys(LANGUAGE_STEMS).filter((code) => words.some((w) => LANGUAGE_STEMS[code]!.some((stem) => w.startsWith(stem))));
  return hits.length === 1 ? hits[0] : undefined;
}

/** The closed fields: a code the journalist's words name is theirs, whatever language they named it in. */
export const CLOSED_FIELDS = Object.keys(LEXICON);

// A claim's shape, beyond the English and Romance words storyboard.ts's SHAPE_WORDS already reads.
const SHAPES: Record<string, string[]> = {
  none: ["zadn", "καμι", "κανεν"],
  maximum: ["maksim", "μεγιστ", "υψηλοτερ", "najwyzsz", "najwieksz"],
  minimum: ["minim", "ελαχιστ", "χαμηλοτερ", "najnizsz", "najmniejsz"],
  comparison: ["porown", "συγκρι"],
  total: ["suma", "συνολ", "lacznie"],
};

/** Some word of the answer names this code of the field (a shape among an explanation, "Żadna z tych form: …"). */
export function namesCode(field: string, code: string, answer: string): boolean {
  const stems = (field === "shape" ? SHAPES : LEXICON[field])?.[code];
  if (!stems) return false;
  return foldWords(answer).some((w) => stems.some((stem) => w.startsWith(stem)));
}

const YES = new Set([
  "yes",
  "yep",
  "yeah",
  "ok",
  "okay",
  "sure",
  "fine",
  "agreed",
  "approved",
  "oui",
  "parfait",
  "ja",
  "si",
  "sim",
  "tak",
  "ναι",
  "ενταξει",
  "dobrze",
  "zgoda",
  "claro",
  "certo",
  "jawohl",
  "genau",
]);
const NO = new Set([
  "no",
  "non",
  "nein",
  "nie",
  "οχι",
  "nao",
  "nee",
  "none",
  "nothing",
  "nada",
  "niente",
  "rien",
  "nic",
  "τιποτα",
]);

// "I don't know" in the stories' languages, folded: the answer leaves the question to the desk.
const UNSURE = [
  /^i don'?t know(?!\p{L})|^not sure(?!\p{L})|^no idea(?!\p{L})/u,
  /^je ne sais pas(?!\p{L})|^aucune idee(?!\p{L})/u,
  /^nie wiem(?!\p{L})/u,
  /^δεν ξερω(?!\p{L})/u,
  /^no se(?!\p{L})|^nao sei(?!\p{L})|^non so(?!\p{L})/u,
  /^ich weiss nicht(?!\p{L})|^weiss nicht(?!\p{L})|^keine ahnung(?!\p{L})/u,
  /^لا ادري(?!\p{L})|^لا اعرف(?!\p{L})|^لا أعرف(?!\p{L})/u,
];

/** The answer leaves the question open: "I don't know.", "Nie wiem.", "Δεν ξέρω.". */
export function isUnsure(answer: string): boolean {
  const folded = String(answer).trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/[’]/g, "'");
  return UNSURE.some((r) => r.test(folded));
}

/** The answer opens with assent: "Yes.", "Tak, zatwierdzone.", "Ναι, εγκρίνεται.". */
export function isAffirmative(answer: string): boolean {
  const first = foldWords(answer)[0];
  return first !== undefined && YES.has(first);
}

/** The answer opens with a refusal: "No, thank you.", "Nie, dziękuję.", "Όχι, ευχαριστώ.". */
export function isNegative(answer: string): boolean {
  const first = foldWords(answer)[0];
  return first !== undefined && NO.has(first);
}

const GREEK: Record<string, string> = {
  α: "a", β: "v", γ: "g", δ: "d", ε: "e", ζ: "z", η: "i", θ: "th", ι: "i", κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x",
  ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "y", φ: "f", χ: "ch", ψ: "ps", ω: "o",
};

/** An id a beat directory can carry: the words folded, Greek spelled in Latin, joined by hyphens. */
export function asId(text: string): string {
  return foldWords(text)
    .map((w) => [...w].map((c) => GREEK[c] ?? c).join("").replace(/[^a-z0-9]/g, ""))
    .filter(Boolean)
    .join("-");
}
