// The base a rate is counted on — per cent, per 1,000, per 10,000, per 100,000 — as the confirmed takeaway reads it
// and as the beat's unit names it. sealed-cm-map-2024 seeded (12B on Osaurus, 2026-11-28): the column is a per cent
// rate and the takeaway says "0.2 per cent", but the beat wrote "deaths per 1,000 live births" and the page printed
// "Chad 9.73 per 1,000", a tenth of the real rate. Every figure was drawn at its own scale, so no scale check saw it.

const BASES = [
  [100, "per cent", String.raw`per\s?cent(?!age)|percent(?!age)|pour\s?cent|prozent|procent|por\s?ciento|per\s?cento|%`],
  [1000, "per 1,000", String.raw`per\s+(?:1[,.\s]?000|thousand)(?!\d)|pour\s+(?:1[\s.]?000|mille)(?!\d)|‰|pro\s+(?:1[.\s]?000|tausend)(?!\d)|na\s+1[\s.]?000(?!\d)`],
  [1e4, "per 10,000", String.raw`per\s+10[,.\s]?000(?!\d)|pour\s+10[\s.]?000(?!\d)`],
  [1e5, "per 100,000", String.raw`per\s+100[,.\s]?000(?!\d)|pour\s+100[\s.]?000(?!\d)`],
];

/** The bases a text names. */
function basesIn(text) {
  return BASES.filter(([, , src]) => new RegExp(src, "iu").test(text)).map(([b]) => b);
}

/**
 * Refuses a unit counted on another base than the one the takeaway reads the drawn values on. The takeaway's base is
 * taken only from a figure some drawn value reads at its own scale ("0.2 per cent" over a drawn 0.2): a change ("fell
 * by 40 per cent") is no reading of the values and decides nothing.
 */
export function assertUnitBase(takeaway, unit, values) {
  const text = String(takeaway ?? "");
  const named = basesIn(String(unit ?? ""));
  if (!text || !named.length) return;
  const finite = values.filter(Number.isFinite);
  for (const [base, name, src] of BASES) {
    const figure = new RegExp(String.raw`(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(?:[\p{L}-]+\s+){0,3}(?:${src})`, "giu");
    for (const m of text.matchAll(figure)) {
      const said = m[1].replace(",", ".");
      const decimals = (said.split(".")[1] ?? "").length;
      if (!finite.some((v) => Number(Math.abs(v).toFixed(decimals)) === Number(said))) continue;
      if (named.includes(base)) return;
      const wrong = BASES.find(([b]) => b === named[0])[1];
      const print = base === 100 ? "%" : name;
      throw new Error(
        `unit "${unit}" says ${wrong}, but the confirmed takeaway reads "${m[0].trim()}" and the drawn values hold ${said}: the values are ${name}, not ${wrong}. A value that works: say ${name} in unit and in format (format: (v) => \`\${v} ${print}\`), and keep the values as they are`,
      );
    }
  }
}

const DENOMINATOR = String.raw`\s+(?:live\s+|[\p{L}-]+\s+)?(?:births?|people|persons|inhabitants|residents|population|children|women|men|naissances|habitants|personnes|enfants|Geburten|Einwohner)\b`;

/**
 * Refuses a text that counts the rate on another base than the beat's unit: Qwen's unit was "per cent" and its alt read
 * "rate of deaths under five per thousand births" (sealed-cm-map-2024 seeded, 2026-11-28), a tenth of the rate drawn,
 * read aloud to whoever cannot see the map. `texts` is [field, text] pairs; `percent` is a format that prints %.
 */
export function assertTextsBase(texts, unit, percent = false) {
  const named = basesIn(String(unit ?? ""));
  const own = named.length ? named : percent ? [100] : [];
  if (!own.length) return;
  const ownName = BASES.find(([b]) => b === own[0])[1];
  for (const [field, text] of texts) {
    for (const t of [text].flat().filter((x) => typeof x === "string")) {
      for (const [base, name, src] of BASES) {
        if (own.includes(base) || base === 100) continue;
        const m = t.match(new RegExp(String.raw`(?:${src})${DENOMINATOR}`, "iu"));
        if (m)
          throw new Error(
            `${field} reads "${m[0].trim()}", but the beat's unit is ${ownName} and so are the values drawn: read ${name}, the drawn values say a rate ${base / own[0]} times smaller than it is. A value that works: say ${ownName} in ${field}, as the unit does`,
          );
      }
    }
  }
}
