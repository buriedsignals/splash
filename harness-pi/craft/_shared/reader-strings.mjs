// The words a kit prints when the beat gives none, in every language a story may be told in. A kit
// looks a default up by key and the story's language (locale.mjs's localeOf); a language the table
// does not carry refuses before anything is drawn, naming the beat field that supplies the words.

export const LANGUAGES = ["en", "fr", "de", "es", "it", "pt", "nl", "pl", "el"];

export const READER_STRINGS = {
  /** A compacted large figure's words: [millions, billions]. "102,9 Md USD" on a Polish plate (sealed6, 2026-12-10). */
  magnitude: {
    en: ["M", "B"], fr: ["M", "Md"], de: ["Mio.", "Mrd."], es: ["M", "mil M"], it: ["Mln", "Mld"],
    pt: ["mi", "bi"], nl: ["mln", "mld"], pl: ["mln", "mld"], el: ["εκ.", "δισ."],
  },
  readingLabel: {
    en: "Reading: ", fr: "Lecture : ", de: "Lesehilfe: ", es: "Lectura: ", it: "Lettura: ",
    pt: "Leitura: ", nl: "Leeswijzer: ", pl: "Jak czytać: ", el: "Ανάγνωση: ",
  },
  sourceLabel: {
    en: "Source: ", fr: "Source : ", de: "Quelle: ", es: "Fuente: ", it: "Fonte: ",
    pt: "Fonte: ", nl: "Bron: ", pl: "Źródło: ", el: "Πηγή: ",
  },
  noData: {
    en: "no data", fr: "pas de données", de: "keine Daten", es: "sin datos", it: "nessun dato",
    pt: "sem dados", nl: "geen gegevens", pl: "brak danych", el: "χωρίς στοιχεία",
  },
  /** A treemap's tail cell: "<count> <label>". */
  switchedRest: {
    en: "countries switched", fr: "pays basculés", de: "Länder gewechselt", es: "países que cambiaron",
    it: "paesi passati", pt: "países que mudaram", nl: "landen gewisseld", pl: "kraje, które zmieniły",
    el: "χώρες που άλλαξαν",
  },
  /** A small-multiples fold: how many panels of how many. */
  foldNote: {
    en: (d, a) => `${d} of ${a} countries`, fr: (d, a) => `${d} des ${a} pays`, de: (d, a) => `${d} der ${a} Länder`,
    es: (d, a) => `${d} de ${a} países`, it: (d, a) => `${d} dei ${a} paesi`, pt: (d, a) => `${d} dos ${a} países`,
    nl: (d, a) => `${d} van de ${a} landen`, pl: (d, a) => `${d} z ${a} krajów`, el: (d, a) => `${d} από ${a} χώρες`,
  },
  /** The word before a group's median in the kit's own readings. */
  medianWord: { en: "median", fr: "médiane", de: "Median", es: "mediana", it: "mediana", pt: "mediana", nl: "mediaan", pl: "mediana", el: "διάμεσος" },
  /** A box plot's option that shows every group as it lands: "the country alone" stood over weather stations (2026-12-11). */
  allGroups: { en: "All", fr: "Tout", de: "Alle", es: "Todo", it: "Tutto", pt: "Tudo", nl: "Alles", pl: "Wszystko", el: "Όλα" },
  /** A box plot's alt text: what the chart is and how many groups it draws, then each group's range. */
  boxPlotOf: {
    en: (n) => `Box plot, ${n} groups.`, fr: (n) => `Boîtes à moustaches, ${n} groupes.`, de: (n) => `Boxplot, ${n} Gruppen.`,
    es: (n) => `Diagrama de cajas, ${n} grupos.`, it: (n) => `Diagramma a scatola, ${n} gruppi.`, pt: (n) => `Diagrama de caixas, ${n} grupos.`,
    nl: (n) => `Boxplot, ${n} groepen.`, pl: (n) => `Wykres pudełkowy, liczba grup: ${n}.`, el: (n) => `Θηκόγραμμα, ${n} ομάδες.`,
  },
  fromTo: {
    en: (a, b) => `from ${a} to ${b}`, fr: (a, b) => `de ${a} à ${b}`, de: (a, b) => `von ${a} bis ${b}`,
    es: (a, b) => `de ${a} a ${b}`, it: (a, b) => `da ${a} a ${b}`, pt: (a, b) => `de ${a} a ${b}`,
    nl: (a, b) => `van ${a} tot ${b}`, pl: (a, b) => `od ${a} do ${b}`, el: (a, b) => `από ${a} έως ${b}`,
  },
  /** A box plot's reading line, around the beat's own whisker rule. */
  boxReading: {
    en: (w) => `Reading: the box holds the middle 50% of the values, the line is the median, the whiskers reach ${w}, and the lone dots are the values beyond them.`,
    fr: (w) => `Lecture : la boîte contient les 50 % centraux des valeurs, le trait est la médiane, les moustaches vont jusqu’à ${w} et les points isolés sont les valeurs qui les dépassent.`,
    de: (w) => `Lesehilfe: Die Box enthält die mittleren 50 % der Werte, der Strich ist der Median, die Antennen reichen bis ${w}, und die einzelnen Punkte sind die Werte darüber hinaus.`,
    es: (w) => `Lectura: la caja contiene el 50 % central de los valores, la línea es la mediana, los bigotes llegan hasta ${w} y los puntos aislados son los valores que los superan.`,
    it: (w) => `Lettura: la scatola contiene il 50% centrale dei valori, la linea è la mediana, i baffi arrivano fino a ${w} e i punti isolati sono i valori che li superano.`,
    pt: (w) => `Leitura: a caixa contém os 50% centrais dos valores, o traço é a mediana, os bigodes vão até ${w} e os pontos isolados são os valores que os ultrapassam.`,
    nl: (w) => `Leeswijzer: de doos bevat de middelste 50% van de waarden, de streep is de mediaan, de snorharen reiken tot ${w} en de losse punten zijn de waarden daarbuiten.`,
    pl: (w) => `Jak czytać: pudełko obejmuje środkowe 50% wartości, kreska to mediana, wąsy sięgają do ${w}, a pojedyncze punkty to wartości poza nimi.`,
    el: (w) => `Ανάγνωση: το κουτί περιέχει το μεσαίο 50% των τιμών, η γραμμή είναι η διάμεσος, οι απολήξεις φτάνουν έως ${w} και οι μεμονωμένες τελείες είναι οι τιμές πέρα από αυτές.`,
  },
  /** What a box plot's marks are, under the journalist's limits: the student's own Greek called the box a bud (2026-12-11). */
  boxKey: {
    en: "The box holds the middle half of the readings, the line is the median, each dot is one reading.",
    fr: "La boîte contient la moitié centrale des mesures, le trait est la médiane, chaque point est une mesure.",
    de: "Die Box enthält die mittlere Hälfte der Messwerte, der Strich ist der Median, jeder Punkt ist ein Messwert.",
    es: "La caja contiene la mitad central de las mediciones, la línea es la mediana, cada punto es una medición.",
    it: "La scatola contiene la metà centrale delle misurazioni, la linea è la mediana, ogni punto è una misurazione.",
    pt: "A caixa contém a metade central das medições, o traço é a mediana, cada ponto é uma medição.",
    nl: "De doos bevat de middelste helft van de metingen, de streep is de mediaan, elke stip is één meting.",
    pl: "Pudełko obejmuje środkową połowę pomiarów, kreska to mediana, każdy punkt to jeden pomiar.",
    el: "Το κουτί περιέχει το μεσαίο μισό των μετρήσεων, η γραμμή είναι η διάμεσος, κάθε κουκκίδα είναι μία μέτρηση.",
  },
  /** A flow map's note on the flows it could not draw: (count, share, long). */
  offFrameRest: {
    en: (c, s, long) => long ? `The ${c} other countries, ${s}% of the total: ribbon too thin, or outside the frame. Those inside the frame carry a dot.` : `The ${c} other countries (${s}% of the total): ribbon too thin, or off frame.`,
    fr: (c, s, long) => long ? `Les ${c} autres pays, ${s} % du total : ruban trop fin, ou pays hors cadre. Ceux qui sont dans le cadre portent un point.` : `Les ${c} autres pays (${s} % du total) : ruban trop fin, ou hors cadre.`,
    de: (c, s, long) => long ? `Die ${c} übrigen Länder, ${s} % der Summe: Band zu schmal oder außerhalb des Ausschnitts. Die im Ausschnitt tragen einen Punkt.` : `Die ${c} übrigen Länder (${s} % der Summe): Band zu schmal oder außerhalb.`,
    es: (c, s, long) => long ? `Los otros ${c} países, ${s} % del total: cinta demasiado fina o fuera del encuadre. Los que están dentro llevan un punto.` : `Los otros ${c} países (${s} % del total): cinta demasiado fina o fuera del encuadre.`,
    it: (c, s, long) => long ? `Gli altri ${c} paesi, ${s}% del totale: nastro troppo sottile o fuori inquadratura. Quelli nell’inquadratura hanno un punto.` : `Gli altri ${c} paesi (${s}% del totale): nastro troppo sottile o fuori inquadratura.`,
    pt: (c, s, long) => long ? `Os outros ${c} países, ${s}% do total: faixa demasiado fina ou fora do enquadramento. Os que estão dentro têm um ponto.` : `Os outros ${c} países (${s}% do total): faixa demasiado fina ou fora do enquadramento.`,
    nl: (c, s, long) => long ? `De ${c} andere landen, ${s}% van het totaal: lint te smal of buiten beeld. Wie in beeld valt, draagt een stip.` : `De ${c} andere landen (${s}% van het totaal): lint te smal of buiten beeld.`,
    pl: (c, s, long) => long ? `Pozostałe kraje (${c}), ${s}% całości: wstęga zbyt cienka lub poza kadrem. Te w kadrze mają kropkę.` : `Pozostałe kraje (${c}; ${s}% całości): wstęga zbyt cienka lub poza kadrem.`,
    el: (c, s, long) => long ? `Οι άλλες ${c} χώρες, ${s}% του συνόλου: πολύ λεπτή ταινία ή εκτός κάδρου. Όσες είναι μέσα στο κάδρο έχουν μια τελεία.` : `Οι άλλες ${c} χώρες (${s}% του συνόλου): πολύ λεπτή ταινία ή εκτός κάδρου.`,
  },
};

/** Every "key:language" the table lacks; the table test holds this empty. */
export function missingReaderStrings(table = READER_STRINGS) {
  return Object.entries(table).flatMap(([key, forms]) => LANGUAGES.filter((l) => forms[l] === undefined).map((l) => `${key}:${l}`));
}

const languageOf = (locale) => String(locale ?? "en").toLowerCase().split(/[-_]/)[0];

/** The default `key` in the story's language; refuses a language the table does not carry. */
export function readerString(key, locale) {
  const forms = READER_STRINGS[key];
  if (!forms) throw new Error(`reader-strings: no key "${key}" — use one of ${Object.keys(READER_STRINGS).join(", ")}, or write the words in beat.mjs`);
  const lang = languageOf(locale);
  const form = forms[lang];
  if (form === undefined)
    throw new Error(`reader-strings: "${key}" has no ${lang} form (the table carries ${LANGUAGES.join(", ")}). Write these words in beat.mjs yourself, in the story's language.`);
  return form;
}

export const foldNoteFor = (locale) => readerString("foldNote", locale);
