// Every ISO 3166-1 alpha-3 code (lukes/ISO-3166-Countries-with-Regional-Codes all.csv, UN M49), plus XKX for Kosovo:
// what tells a real country outside a map's shapes (a row the map cannot draw) from a key that is no code at all.
export const WORLD_ISO3 = new Set([
  "ABW", "AFG", "AGO", "AIA", "ALA", "ALB", "AND", "ARE", "ARG", "ARM", "ASM", "ATA", "ATF", "ATG", "AUS", "AUT",
  "AZE", "BDI", "BEL", "BEN", "BES", "BFA", "BGD", "BGR", "BHR", "BHS", "BIH", "BLM", "BLR", "BLZ", "BMU", "BOL",
  "BRA", "BRB", "BRN", "BTN", "BVT", "BWA", "CAF", "CAN", "CCK", "CHE", "CHL", "CHN", "CIV", "CMR", "COD", "COG",
  "COK", "COL", "COM", "CPV", "CRI", "CUB", "CUW", "CXR", "CYM", "CYP", "CZE", "DEU", "DJI", "DMA", "DNK", "DOM",
  "DZA", "ECU", "EGY", "ERI", "ESH", "ESP", "EST", "ETH", "FIN", "FJI", "FLK", "FRA", "FRO", "FSM", "GAB", "GBR",
  "GEO", "GGY", "GHA", "GIB", "GIN", "GLP", "GMB", "GNB", "GNQ", "GRC", "GRD", "GRL", "GTM", "GUF", "GUM", "GUY",
  "HKG", "HMD", "HND", "HRV", "HTI", "HUN", "IDN", "IMN", "IND", "IOT", "IRL", "IRN", "IRQ", "ISL", "ISR", "ITA",
  "JAM", "JEY", "JOR", "JPN", "KAZ", "KEN", "KGZ", "KHM", "KIR", "KNA", "KOR", "KWT", "LAO", "LBN", "LBR", "LBY",
  "LCA", "LIE", "LKA", "LSO", "LTU", "LUX", "LVA", "MAC", "MAF", "MAR", "MCO", "MDA", "MDG", "MDV", "MEX", "MHL",
  "MKD", "MLI", "MLT", "MMR", "MNE", "MNG", "MNP", "MOZ", "MRT", "MSR", "MTQ", "MUS", "MWI", "MYS", "MYT", "NAM",
  "NCL", "NER", "NFK", "NGA", "NIC", "NIU", "NLD", "NOR", "NPL", "NRU", "NZL", "OMN", "PAK", "PAN", "PCN", "PER",
  "PHL", "PLW", "PNG", "POL", "PRI", "PRK", "PRT", "PRY", "PSE", "PYF", "QAT", "REU", "ROU", "RUS", "RWA", "SAU",
  "SDN", "SEN", "SGP", "SGS", "SHN", "SJM", "SLB", "SLE", "SLV", "SMR", "SOM", "SPM", "SRB", "SSD", "STP", "SUR",
  "SVK", "SVN", "SWE", "SWZ", "SXM", "SYC", "SYR", "TCA", "TCD", "TGO", "THA", "TJK", "TKL", "TKM", "TLS", "TON",
  "TTO", "TUN", "TUR", "TUV", "TWN", "TZA", "UGA", "UKR", "UMI", "URY", "USA", "UZB", "VAT", "VCT", "VEN", "VGB",
  "VIR", "VNM", "VUT", "WLF", "WSM", "XKX", "YEM", "ZAF", "ZMB", "ZWE"
]);

/** A place code: an ISO alpha-3 code, or an Our World in Data code (OWID_KOS Kosovo, OWID_WRL and the aggregates). */
export const isPlaceCode = (key) => WORLD_ISO3.has(String(key)) || /^OWID_[A-Z]+$/.test(String(key));

/**
 * The rows a map can draw, and the real places it cannot (outside its shapes or its grid): a place code the map does
 * not hold is a row left out, not a key to correct. Any other key stays, for the refusal that names the code it takes.
 */
export function rowsOnMap(rows, drawable, keyOf = (r) => r.key) {
  const kept = [];
  const outside = [];
  for (const r of rows) (!drawable.has(keyOf(r)) && isPlaceCode(keyOf(r)) ? outside : kept).push(r);
  return { kept, outside };
}

/**
 * The same rule for the kits whose rows are keyed by `iso`: rows the map cannot draw (the World aggregate, a territory
 * with no shape) are taken out of beat.rows and named, so the join refuses only a key that is no code. sealed4 web world
 * map (12B, 2026-11-29) was refused "GIB" (Gibraltar) and "OWID_WRL" (World), told the kit drew Europe only.
 */
export function keepDrawnRows(beat, drawable) {
  if (!Array.isArray(beat.rows)) return;
  const { kept, outside } = rowsOnMap(beat.rows, drawable, (r) => String(r.iso));
  if (!outside.length || !kept.length) return;
  beat.rows = kept;
  console.log(`NOTE — left out ${outside.length} rows the map has no shape for: ${outside.slice(0, 12).map((r) => `${r.name ?? r.iso} (${r.iso})`).join(", ")}${outside.length > 12 ? "…" : ""}; a figure for the world or a region belongs in the words, not on the map`);
}
