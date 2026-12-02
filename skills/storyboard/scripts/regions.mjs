// twin/skills/storyboard/scripts/regions.mjs
//
// THE REGION A SUPERLATIVE IS ABOUT. "Ukraine had the lowest fertility rate in Europe" is a claim about
// Europe's rows, and the extreme check used to compute it over every row of the period — Macao,
// Hong Kong, South Korea — and called a true sentence contradicted (sealed2-fr-europe-lowest, 12B on
// Osaurus, 2026-11-24: the run recorded `grounding: overridden` for a takeaway its own data supports).
//
// Membership is read from an ISO 3166-1 alpha-3 code column, never from names: a name table misses
// "South Korea" against "Korea, Republic of", and a region whose members are partly unreadable cannot
// say who holds its extreme. A table without such a column, or a sentence naming a region this file
// does not define, is answered "unverifiable", never against the whole world.
//
// UN M49 regions, generated from lukes/ISO-3166-Countries-with-Regional-Codes (all.csv, fetched
// 2026-11-24); Kosovo (XKX, and Our World in Data's OWID_KOS) added to Europe and Taiwan (TWN) to Asia,
// which M49 does not list. The European Union is its 27 members since 2020-02-01. Aggregate rows (OWID_EUR, World) carry
// no member code and so never enter a region's slice.

export const REGION_MEMBERS = Object.freeze({
  "Africa": Object.freeze(["AGO", "ATF", "BDI", "BEN", "BFA", "BWA", "CAF", "CIV", "CMR", "COD", "COG", "COM", "CPV", "DJI", "DZA", "EGY", "ERI", "ESH", "ETH", "GAB", "GHA", "GIN", "GMB", "GNB", "GNQ", "IOT", "KEN", "LBR", "LBY", "LSO", "MAR", "MDG", "MLI", "MOZ", "MRT", "MUS", "MWI", "MYT", "NAM", "NER", "NGA", "REU", "RWA", "SDN", "SEN", "SHN", "SLE", "SOM", "SSD", "STP", "SWZ", "SYC", "TCD", "TGO", "TUN", "TZA", "UGA", "ZAF", "ZMB", "ZWE"]),
  "Americas": Object.freeze(["ABW", "AIA", "ARG", "ATG", "BES", "BHS", "BLM", "BLZ", "BMU", "BOL", "BRA", "BRB", "BVT", "CAN", "CHL", "COL", "CRI", "CUB", "CUW", "CYM", "DMA", "DOM", "ECU", "FLK", "GLP", "GRD", "GRL", "GTM", "GUF", "GUY", "HND", "HTI", "JAM", "KNA", "LCA", "MAF", "MEX", "MSR", "MTQ", "NIC", "PAN", "PER", "PRI", "PRY", "SGS", "SLV", "SPM", "SUR", "SXM", "TCA", "TTO", "URY", "USA", "VCT", "VEN", "VGB", "VIR"]),
  "Asia": Object.freeze(["AFG", "ARE", "ARM", "AZE", "BGD", "BHR", "BRN", "BTN", "CHN", "CYP", "GEO", "HKG", "IDN", "IND", "IRN", "IRQ", "ISR", "JOR", "JPN", "KAZ", "KGZ", "KHM", "KOR", "KWT", "LAO", "LBN", "LKA", "MAC", "MDV", "MMR", "MNG", "MYS", "NPL", "OMN", "PAK", "PHL", "PRK", "PSE", "QAT", "SAU", "SGP", "SYR", "THA", "TJK", "TKM", "TLS", "TUR", "TWN", "UZB", "VNM", "YEM"]),
  "Europe": Object.freeze(["ALA", "ALB", "AND", "AUT", "BEL", "BGR", "BIH", "BLR", "CHE", "CZE", "DEU", "DNK", "ESP", "EST", "FIN", "FRA", "FRO", "GBR", "GGY", "GIB", "GRC", "HRV", "HUN", "IMN", "IRL", "ISL", "ITA", "JEY", "LIE", "LTU", "LUX", "LVA", "MCO", "MDA", "MKD", "MLT", "MNE", "NLD", "NOR", "OWID_KOS", "POL", "PRT", "ROU", "RUS", "SJM", "SMR", "SRB", "SVK", "SVN", "SWE", "UKR", "VAT", "XKX"]),
  "Latin America": Object.freeze(["ABW", "AIA", "ARG", "ATG", "BES", "BHS", "BLM", "BLZ", "BOL", "BRA", "BRB", "BVT", "CHL", "COL", "CRI", "CUB", "CUW", "CYM", "DMA", "DOM", "ECU", "FLK", "GLP", "GRD", "GTM", "GUF", "GUY", "HND", "HTI", "JAM", "KNA", "LCA", "MAF", "MEX", "MSR", "MTQ", "NIC", "PAN", "PER", "PRI", "PRY", "SGS", "SLV", "SUR", "SXM", "TCA", "TTO", "URY", "VCT", "VEN", "VGB", "VIR"]),
  "Oceania": Object.freeze(["ASM", "AUS", "CCK", "COK", "CXR", "FJI", "FSM", "GUM", "HMD", "KIR", "MHL", "MNP", "NCL", "NFK", "NIU", "NRU", "NZL", "PCN", "PLW", "PNG", "PYF", "SLB", "TKL", "TON", "TUV", "UMI", "VUT", "WLF", "WSM"]),
  "South America": Object.freeze(["ARG", "BOL", "BRA", "BVT", "CHL", "COL", "ECU", "FLK", "GUF", "GUY", "PER", "PRY", "SGS", "SUR", "URY", "VEN"]),
  "European Union": Object.freeze(["AUT", "BEL", "BGR", "CYP", "CZE", "DEU", "DNK", "ESP", "EST", "FIN", "FRA", "GRC", "HRV", "HUN", "IRL", "ITA", "LTU", "LUX", "LVA", "MLT", "NLD", "POL", "PRT", "ROU", "SVK", "SVN", "SWE"]),
});

// Each phrasing a sentence uses for a region, longest first so "European Union" is not read as Europe.
// A region word in the story's language (case kept: "eu" is French for "had"): English, French, Spanish, Portuguese,
// German. sealed5-cc-oceanie (Qwen3.5-9B, 2026-11-30) wrote "Océanie", which the English words never read, and the hex
// grid drew the world.
const L = (body) => new RegExp(`(?<![\\p{L}])(?:${body})(?![\\p{L}])`, "u");
const SCOPE_WORDS = [
  ["European Union", L("(?:the\\s+)?European\\s+Union|EU|UE|Union\\s+europ[ée]enne|Uni[óo]n\\s+Europea|Uni[ãa]o\\s+Europeia|Europ[äa]ische[nr]?\\s+Union")],
  ["Latin America", L("Latin[-\\s]American?|Am[ée]rique\\s+latine|Am[ée]rica\\s+Latina|Lateinamerika|latino-?am[ée]ricain(?:e|s|es)?|latinoamerican[oa]s?")],
  ["South America", L("South[-\\s]American?|Am[ée]rique\\s+du\\s+Sud|Am[ée]rica\\s+del\\s+Sur|Am[ée]rica\\s+do\\s+Sul|S[üu]damerika")],
  ["North America", L("North[-\\s]American?|Am[ée]rique\\s+du\\s+Nord|Am[ée]rica\\s+del\\s+Norte|Nordamerika")],
  ["Americas", L("(?:the\\s+)?Americas|(?:les\\s+)?Am[ée]riques|(?:las\\s+)?Am[ée]ricas")],
  ["Europe", L("Europe(?:'s|’s)?|European|Europa|europ[ée]en(?:ne)?s?|europe[oa]s?|europ[äa]isch(?:e[nmrs]?)?")],
  ["Africa", L("Africa(?:'s|’s)?|African|Afrique|africain(?:e|s|es)?|[ÁA]frica|africano?s?|Afrika|afrikanisch(?:e[nmrs]?)?")],
  ["Asia", L("Asia(?:'s|’s)?|Asian|Asie|asiatiques?|[ÁA]sia|asi[áa]tic[oa]s?|Asien|asiatisch(?:e[nmrs]?)?")],
  ["Oceania", L("Oceania(?:'s|’s)?|Oc[ée]anie|Ocean[íi]a|Oce[âa]nia|Ozeanien")],
];

/** A sentence about the whole world ("the lowest in the world", "le plus bas du monde"): no region scopes it. */
export const worldScoped = (sentence) =>
  /\b(?:in|of|across)\s+the\s+world\b|\bworld(?:'s|’s|wide)\b|\bglobal(?:ly)?\b|\b(?:du|au|dans\s+le)\s+monde\b|\bmondial(?:e|es|ement)?\b|\b(?:del|en\s+el)\s+mundo\b|\bdo\s+mundo\b|\bmundial(?:es|mente)?\b|\bder\s+Welt\b|\bweltweit\b/i.test(String(sentence ?? ""));

// Territories that are not states: dependencies of another state, and Western Sahara. A sentence about a region's
// COUNTRIES ranks states only — "Gabon was the most urban country in Africa" is true, and Réunion (97.3%, a French
// department) is not a country (sealed3-ur-africa-map, whose own limits say so; 2026-11-28). A sentence that does
// not say "country" keeps every member, territories included.
export const TERRITORIES = Object.freeze(new Set(["ABW", "AIA", "ALA", "ASM", "ATF", "BES", "BLM", "BMU", "BVT", "CCK", "CUW", "CXR", "CYM", "ESH", "FLK", "FRO", "GGY", "GIB", "GLP", "GRL", "GUF", "GUM", "HKG", "HMD", "IMN", "IOT", "JEY", "MAC", "MAF", "MNP", "MSR", "MTQ", "MYT", "NCL", "NFK", "PCN", "PRI", "PYF", "REU", "SGS", "SHN", "SJM", "SPM", "SXM", "TCA", "TKL", "UMI", "VGB", "VIR", "WLF"]));
const COUNTRIES_WORD = /\b(?:countr(?:y|ies)|nations?|states|pays|pa[íi]s(?:es)?|L[äa]nder|Land)\b/i;

// "North America" is not one set: M49's Northern America is the US, Canada, Bermuda, Greenland and
// Saint Pierre; Our World in Data's North America adds Central America and the Caribbean. Naming it
// is answered as a region this file will not choose a reading of.
const AMBIGUOUS = { "North America": "M49's Northern America and the North America of Our World in Data and many atlases are different sets of countries" };

/**
 * The region a sentence scopes its superlative to, or null when it names none. A sentence naming the
 * world as well ("the lowest in the world, and in Europe") is not scoped: the world is the default.
 * @returns {{ name: string, members?: ReadonlySet<string>, countriesOnly?: true, ambiguous?: string, several?: string[] } | null}
 */
export function regionScopeIn(sentence) {
  const text = String(sentence ?? "");
  if (worldScoped(text)) return null;
  const named = [];
  let rest = text;
  for (const [name, word] of SCOPE_WORDS) {
    if (!word.test(rest)) continue;
    named.push(name);
    rest = rest.replace(new RegExp(word.source, `${word.flags}g`), " ");
  }
  if (named.length === 0) return null;
  if (named.length > 1) return { name: named[0], several: named };
  if (AMBIGUOUS[named[0]]) return { name: named[0], ambiguous: AMBIGUOUS[named[0]] };
  const countriesOnly = COUNTRIES_WORD.test(text);
  const members = REGION_MEMBERS[named[0]].filter((code) => !countriesOnly || !TERRITORIES.has(code));
  return { name: named[0], members: new Set(members), ...(countriesOnly ? { countriesOnly: true } : {}) };
}

/** The column of a table that holds ISO 3166-1 alpha-3 codes, or null. */
export function iso3ColumnOf(columns, rows) {
  const known = new Set(Object.values(REGION_MEMBERS).flat());
  for (const column of columns) {
    const values = rows.map((r) => String(r[column.name] ?? "").trim()).filter((v) => v !== "");
    if (values.length === 0) continue;
    const coded = values.filter((v) => /^(?:[A-Z]{3}|OWID_[A-Z]+)$/.test(v));
    if (coded.length / values.length >= 0.9 && coded.some((v) => known.has(v))) return column;
  }
  return null;
}
