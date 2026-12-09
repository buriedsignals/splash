// The Node half every AREA-map gesture kit shares (choropleth, tile cartogram, hex cartogram, dot density): the beat
// read and guarded in the order the bar kits use, the geo adapter built on its rows, and the claim read from
// STORYBOARD.md. Each kit's render-beat.mjs is a thin file that calls these with its variant and its format's
// scheduler. A refusal prints `REFUSED — <field>: <fix>`; with SPLASH_GESTURE_REPAIR=1 each gesture refusal's fix is
// applied instead (`REPAIRED gestures: …`) and the list staged again. Nothing here refuses the data's SHAPE: a place
// with no value is drawn as no data, long names wrap, any count of places is laid out.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createGeo } from "./gesture-family-geo.mjs";
import { areaWeightedMean } from "./country-areas.mjs";
export { areaWeightedMean };
import { gridCodes } from "./gesture-geo-area-shapes.mjs";
import { WORLD_ISO3, rowsOnMap } from "./world-codes.mjs";
import { regionScopeIn, worldScoped } from "./regions.mjs";
import { withRegions } from "./admin1.mjs";
import { assertTextsBase } from "./unit-base.mjs";
import { GestureRefusal } from "./gesture-core.mjs";
import { applyStoryboard, assertHeadlineNumbersDrawn, assertNumbers, errorText, fixHint, importBeat, evenDecimals, groupThousands, rowFacts, runCheck, titleDecimals } from "./guards.mjs";
import { formatNumber } from "./locale.mjs";

export const AREA_VARIANTS = ["choropleth", "cartogram-area-distortion-and-tile-cartogram", "hex-grid-spatial-binning-and-hex-cartogram", "dot-density"];

const REQUIRED = ["eyebrow", "gestures", "unit", "format", "title", "limits", "reading", "source", "alt", "check"];

/** The STORYBOARD.md front matter, field by field. */
export function storyFront(here) {
  const file = join(here, "..", "..", "STORYBOARD.md");
  const text = existsSync(file) ? readFileSync(file, "utf8").split("---")[1] ?? "" : "";
  return (key) => text.match(new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1]?.replace(/\\"/g, '"');
}

/** A refusal as the 12B reads it: the field, what is wrong, and a value that works. */
export function refusalText(error) {
  if (!(error instanceof GestureRefusal)) return errorText(error);
  return `${error.message}${fixHint(error)}`;
}

const mode = (xs) => {
  const n = new Map();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
};

/**
 * The places the map draws and data.json reports that the beat's rows leave out, each with its value at the rows' own
 * year: the code column is the one holding the rows' keys, the measure the column their values were read from, the
 * year the one those rows share. A beat that types its own list of codes left out Spain and the United Kingdom under
 * "the lowest rate in Europe" (sealed2-fr-europe-lowest, 12B, 2026-11-24).
 */
export function placesLeftOut(rows, drawable, table, atYear = undefined) {
  const cols = table?.columns ?? [];
  const data = table?.rows ?? [];
  const keys = new Set(rows.map((r) => r.key));
  const codeCol = cols.findIndex((c, i) => c.type !== "number" && data.some((d) => keys.has(String(d[i]))));
  if (codeCol < 0) return [];
  const nameCol = cols.findIndex((c, i) => i !== codeCol && c.type !== "number");
  const yearCol = cols.findIndex((c) => /^(year|years|ann[ée]es?|jahr|año|anno|date)$/i.test(c.name));
  const read = [];
  for (const r of rows) {
    if (r.value === null) continue;
    for (const d of data) {
      if (String(d[codeCol]) !== r.key) continue;
      const i = d.findIndex((cell, j) => j !== yearCol && cols[j]?.type === "number" && Math.abs(Number(cell) - r.value) < 1e-9);
      if (i >= 0) read.push({ col: i, year: yearCol >= 0 ? d[yearCol] : undefined });
    }
  }
  const valueCol = mode(read.map((x) => x.col));
  if (valueCol === undefined) return [];
  const year = yearCol < 0 ? undefined : atYear !== undefined && data.some((d) => d[yearCol] === atYear) ? atYear : mode(read.filter((x) => x.col === valueCol).map((x) => x.year));
  const out = [];
  for (const d of data) {
    const key = String(d[codeCol]);
    if (keys.has(key) || !drawable.has(key) || (yearCol >= 0 && d[yearCol] !== year)) continue;
    const value = Number(d[valueCol]);
    if (d[valueCol] === null || d[valueCol] === "" || !Number.isFinite(value) || out.some((p) => p.key === key)) continue;
    out.push({ key, name: String(nameCol >= 0 ? d[nameCol] : key), value, ...(year === undefined ? {} : { year }) });
  }
  return out;
}

/**
 * Rows whose name is only their code ({ key: "MLT", name: "MLT" }) take the place's name from data.json, so a name
 * gesture prints "Malta", not "MLT" (sealed2-fr-europe-lowest, Qwen3.5-9B, 2026-11-25). A name the beat wrote stays.
 */
export function namesFromData(rows, table) {
  const cols = table?.columns ?? [];
  const data = table?.rows ?? [];
  const keys = new Set(rows.map((r) => r.key));
  const codeCol = cols.findIndex((c, i) => c.type !== "number" && data.some((d) => keys.has(String(d[i]))));
  if (codeCol < 0) return;
  const nameCol = cols.findIndex((c, i) => i !== codeCol && c.type !== "number");
  if (nameCol < 0) return;
  const named = [];
  for (const r of rows) {
    if (r.name !== r.key) continue;
    const d = data.find((x) => String(x[codeCol]) === r.key && x[nameCol] !== null && String(x[nameCol]).trim());
    if (!d) continue;
    r.name = String(d[nameCol]).trim();
    named.push(`${r.key} → ${r.name}`);
  }
  if (named.length) console.log(`NOTE — rows named only by their code take data.json's name: ${named.slice(0, 8).join(", ")}${named.length > 8 ? "…" : ""} (write { name } to print another)`);
}

/**
 * A takeaway about Europe as a whole (every place the Europe shapes draw), not about a union inside it: "no European
 * country", "en Europe" are; "the European Union", "l'UE", "la zone euro", "Schengen" are not.
 */
export function wholeEuropeClaim(text) {
  const t = String(text ?? "");
  if (/\b(EU|UE|EEA|EEE|EWR|eurozone|euro ?area|zone euro|eurozona|Schengen)\b|european union|union europ|europäische union|unión europea|unione europea/i.test(t)) return false;
  return /europ/i.test(t);
}

// Members of the European Union (Cyprus) or the Council of Europe that UN M49 seats in Asia: a European table holds
// them (Eurostat lists Cyprus and Turkey), so a Europe takeaway keeps their rows rather than dropping them.
const EUROPE_TRANSCONTINENTAL = new Set(["CYP", "TUR", "GEO", "ARM", "AZE"]);

/**
 * Rows under a takeaway scoped to one region ("the most in Europe", "en Afrique") are that region's places: the window
 * is read from the rows, and a beat passing every country of the year drew the whole world under a Europe takeaway
 * (sealed4-mo-europe-map, Qwen3.5-9B, 2026-11-29). Membership is the claim check's own (regions.mjs, UN M49); a union
 * inside a region keeps its context, and a row that is no country code (an aggregate) is left to the map's own rule.
 */
export function rowsInRegion(rows, takeaway, beatWords = []) {
  // A takeaway naming places and no region (sealed5-cc-oceanie: four countries, "Cuisson · Océanie" as eyebrow) takes
  // the region the beat's own eyebrow or title names; a takeaway about the world is never narrowed.
  const region = regionScopeIn(takeaway) ?? (worldScoped(takeaway) ? null : beatWords.map(regionScopeIn).find((r) => r?.members) ?? null);
  if (!region?.members || region.name === "European Union") return { kept: rows, outside: [], region: null };
  const kept = region.name === "Europe" ? (k) => region.members.has(k) || EUROPE_TRANSCONTINENTAL.has(k) : (k) => region.members.has(k);
  const outside = rows.filter((r) => WORLD_ISO3.has(String(r.key)) && !kept(String(r.key)));
  if (!outside.length || !rows.some((r) => region.members.has(String(r.key)))) return { kept: rows, outside: [], region: null };
  return { kept: rows.filter((r) => !outside.includes(r)), outside, region: region.name };
}

// The sovereign states of the UN M49 region Europe, plus Kosovo: the places a claim about "Europe" is about.
export const EUROPE_STATES = new Set([
  "ALB", "AND", "AUT", "BLR", "BEL", "BIH", "BGR", "HRV", "CZE", "DNK", "EST", "FIN", "FRA", "DEU", "GRC", "HUN",
  "ISL", "IRL", "ITA", "XKX", "OWID_KOS", "LVA", "LIE", "LTU", "LUX", "MLT", "MDA", "MCO", "MNE", "NLD", "MKD", "NOR",
  "POL", "PRT", "ROU", "RUS", "SMR", "SRB", "SVK", "SVN", "ESP", "SWE", "CHE", "UKR", "GBR", "VAT",
]);

/**
 * Rows that leave out places the Europe map draws and data.json reports: refused under a takeaway about Europe (the map
 * would draw Spain as blank under "the lowest in Europe"), only noted under one about a union inside it. Returns the
 * note, "" when nothing is left out.
 */
export function assertEuropeDrawn(rows, drawable, table, takeaway) {
  const all = placesLeftOut(rows, drawable, table);
  if (!all.length) return "";
  // Only the region's own members are owed to a claim about it: a Europe window also draws Algeria, Armenia, Greenland…
  // Any region regions.mjs defines is held the same way (sealed5-cc-latam-map, 12B, 2026-11-29: a typed region list
  // left Chile, Bolivia and Uruguay grey under "the lowest share in Latin America and the Caribbean").
  const region = owedRegion(takeaway);
  const owed = region ? all.filter((p) => region.owes(p.key)) : [];
  const left = owed.length ? owed : all;
  const names = `${left.slice(0, 8).map((p) => p.name).join(", ")}${left.length > 8 ? ` and ${left.length - 8} more` : ""}`;
  const year = left[0].year ?? null;
  if (owed.length)
    throw new Error(`rows leave out ${names}, ${region.name === "Europe" ? "European states" : `places in ${region.name}`} data.json reports${year === null ? "" : ` for ${year}`}: the takeaway is about ${region.name}, so add every one of them to rows — their codes: ${left.map((p) => JSON.stringify(p.key)).join(", ")}`);
  return `NOTE — rows leave out ${names}, which data.json reports and the map draws: they are drawn as land outside the story`;
}

/** The region a takeaway is about as a whole, and the places a map of it owes the reader; null when it names none. */
function owedRegion(takeaway) {
  const scope = regionScopeIn(takeaway);
  return wholeEuropeClaim(takeaway)
    ? { name: "Europe", owes: (k) => EUROPE_STATES.has(k) }
    : scope?.members && scope.name !== "European Union" && scope.name !== "Europe"
      ? { name: scope.name, owes: (k) => scope.members.has(k) }
      : null;
}

/**
 * The members of the takeaway's region that data.json reports and the rows leave out, at the takeaway's year: a beat
 * that types its own region list left out Haiti, the subject, under "the lowest share in Latin America and the
 * Caribbean" (sealed5-cc-latam-map, Qwen3.5-9B, 2026-11-30). The code holds the region, not the model's list.
 */
export function regionMembersLeftOut(rows, table, takeaway) {
  const region = owedRegion(takeaway);
  if (!region || !table) return [];
  const asked = String(takeaway ?? "").match(/\b(1[89]\d\d|20\d\d)\b/)?.[1];
  return placesLeftOut(rows, { has: region.owes }, table, asked === undefined ? undefined : Number(asked));
}

/** Runs a kit body, printing REFUSED and exiting 1 on any refusal. */
export async function refusingGeo(body) {
  try {
    await body();
  } catch (error) {
    console.log(`REFUSED — ${refusalText(error)}`);
    process.exit(1);
  }
}

/**
 * The beat read and guarded: rows (one per place; a dot map's rows are counted from its points), the drawn values,
 * check(), the title's figures, then the geo adapter and the claim.
 */
export async function readGeoBeat(here, variant) {
  const beat = await importBeat(here);
  applyStoryboard(beat, here, variant === "choropleth" || variant === "dot-density" ? {} : {});
  const missing = REQUIRED.filter((k) => beat[k] === undefined);
  if (variant === "dot-density" ? beat.points === undefined : beat.rows === undefined) missing.unshift(variant === "dot-density" ? "points" : "rows");
  if (missing.length) throw new Error(`beat.mjs is missing ${missing.join(", ")}: give each as a field of the default export (export default { …, ${missing[0]}: … }), not as a separate export (see CONTRACT.md)`);
  for (const fn of ["format", "check"]) if (typeof beat[fn] !== "function") throw new Error(`beat.mjs: ${fn} must be a function (see CONTRACT.md)`);
  if (!Array.isArray(beat.gestures)) throw new Error("beat.mjs: gestures must be an array of { do, mark | marks, …, note } (see CONTRACT.md)");

  let rows;
  let points;
  let held;
  let leftOut = [];
  if (variant === "dot-density") {
    if (!Array.isArray(beat.points) || !beat.points.length) throw new Error("points must be one { lon, lat, group } per dot (see CONTRACT.md)");
    const bad = beat.points.filter((p) => !Number.isFinite(p.lon) || !Number.isFinite(p.lat) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180);
    if (bad.length) throw new Error(`${bad.length} points have no usable lon/lat (e.g. ${JSON.stringify(bad[0])}): Number() the coordinate columns, and leave out rows with none (say so in limits)`);
    const counts = new Map();
    for (const p of beat.points) counts.set(String(p.group), (counts.get(String(p.group)) ?? 0) + 1);
    const names = beat.groupNames ?? {};
    rows = [...counts].map(([key, n]) => ({ key, name: String(names[key] ?? key), value: n })).sort((a, b) => b.value - a.value);
    points = beat.points.map((p) => ({ lon: p.lon, lat: p.lat, key: String(p.group) }));
  } else {
    if (!Array.isArray(beat.rows) || !beat.rows.length) throw new Error("rows must be one { key, name, value } per place (see CONTRACT.md)");
    rows = beat.rows.map((r) => ({ key: String(r.key ?? r.iso ?? r.code ?? ""), name: String(r.name ?? r.key), value: r.value === null || r.value === undefined || r.value === "" ? null : Number(r.value) }));
    held = new Set(rows.filter((r) => r.value !== null).map((r) => r.key)).size;
    const takeaway = storyFront(here)("takeaway") ?? [beat.title].flat()[0];
    const owedFile = join(here, "data.json");
    const filled = regionMembersLeftOut(rows, existsSync(owedFile) ? JSON.parse(readFileSync(owedFile, "utf8")) : null, takeaway);
    if (filled.length) {
      rows = [...rows, ...filled.map(({ key, name, value }) => ({ key, name, value }))];
      console.log(`NOTE — rows left out ${filled.slice(0, 8).map((p) => p.name).join(", ")}${filled.length > 8 ? ` and ${filled.length - 8} more` : ""}, which data.json reports${filled[0].year === undefined ? "" : ` for ${filled[0].year}`} in ${owedRegion(takeaway).name}, the region the takeaway is about: drawn from data.json`);
    }
    const scoped = rowsInRegion(rows, storyFront(here)("takeaway") ?? [beat.title].flat()[0], [beat.eyebrow, ...[beat.title].flat()].filter((w) => typeof w === "string"));
    if (scoped.region) {
      rows = scoped.kept;
      leftOut = scoped.outside;
      console.log(`left out ${scoped.outside.length} rows outside ${scoped.region}, the region the takeaway is about: ${scoped.outside.slice(0, 12).map((r) => r.name).join(", ")}${scoped.outside.length > 12 ? "…" : ""}`);
    }
    // sealed2-fr-europe-lowest (12B, 2026-11-24): a beat that passes every country of data.json is told nothing wrong
    // about the ones the map holds; the others are drawn nowhere and named in the render's output.
    // A grid the beat does not give is generated over the world shapes for its own rows (an African tile map has no
    // designed grid), so the cells the map can hold are the generated grid's.
    const shapes = readShapes(here, rows.map((r) => r.key));
    const drawable = new Set(variant === "choropleth" ? (shapes?.features ?? []).map((f) => f.properties?.iso) : gridCodes(variant, beat.grid, rows, shapes));
    const { kept, outside } = rowsOnMap(rows, drawable);
    if (outside.length && kept.length) {
      rows = kept;
      leftOut = [...leftOut, ...outside];
      console.log(`left out ${outside.length} rows the map does not hold (it draws ${drawable.size} places in its window): ${outside.slice(0, 12).map((r) => r.name).join(", ")}${outside.length > 12 ? "…" : ""}`);
    }
    const dataPath = join(here, "data.json");
    const table = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, "utf8")) : null;
    rows = onePlaceRow(rows, table, storyFront(here)("takeaway") ?? [beat.title].flat()[0]);
    if (beat.limits !== undefined) {
      const said = limitsCounted([beat.limits].flat(), beat.rows.length, [held, beat.rows.length], rows);
      if (said.some((t, i) => t !== [beat.limits].flat()[i])) {
        console.log(`NOTE: limits counted the rows the beat holds (${beat.rows.length}, ${held} with a value) where the map draws ${rows.length} places; printed the map's count`);
        beat.limits = Array.isArray(beat.limits) ? said : said[0];
      }
    }
    namesFromData(rows, table);
    if (variant === "choropleth") {
      const note = assertEuropeDrawn(rows, drawable, table, storyFront(here)("takeaway") ?? [beat.title].flat()[0]);
      if (note) console.log(note);
    }
    if (variant !== "choropleth") {
      const codes = new Set(gridCodes(variant, beat.grid, rows, shapes));
      const off = rows.filter((r) => !codes.has(r.key)).map((r) => r.key);
      if (off.length) throw new Error(`the grid has no cell for ${off.join(", ")}; it places ${[...codes].join(" ")}: leave those rows out (and say so in limits), or give grid`);
    }
  }
  assertNumbers(rows.filter((r) => r.value !== null).map((r) => [r.key, r.value]));
  runCheck(beat);
  const values = rows.filter((r) => r.value !== null).map((r) => r.value);
  const titles = [beat.title].flat();
  beat.format = mapFormat(beat.format, titles, values, Array.isArray(beat.breaks) ? beat.breaks : []);
  const breaks = beat.breaks ?? undefined;
  const geo = createGeo({ variant, rows, breaks, leftOut });
  // Shares in % are the map's own readings, and so is their mean (what pull-back states).
  const percent = typeof beat.format === "function" && /%/.test(String(beat.format(50)));
  const mean = values.reduce((t, v) => t + v, 0) / (values.length || 1);
  // Counted by territory rather than by place (a cartogram's "au kilomètre carré"): the same values, weighted by area.
  const byArea = variant === "dot-density" ? null : areaWeightedMean(rows.filter((r) => r.value !== null));
  const readings = [...values, ...geo.breaks, rows.length, values.length, mean, ...(byArea === null ? [] : [byArea])];
  const what = variant === "dot-density" ? "groups" : "places";
  assertHeadlineNumbersDrawn(titles[0], readings, what, undefined, { percent });
  // The alt is read aloud in the title's place: it may not state a figure the title could not (TUNE.md H3).
  beat.alt = assertAltsDrawn(beat.alt, readings, what, values, percent, undefined, variant === "dot-density" ? held : [held, beat.rows.length]);
  assertTextsBase([["alt", beat.alt], ["title", titles], ["limits", beat.limits], ["reading", beat.reading]], beat.unit, percent);

  const front = storyFront(here);
  const claim = {
    language: front("language"), takeaway: front("takeaway") ?? titles[0],
    subject: front("subject"),
    comparison: front("comparison"),
    entity: front("claimEntity"),
    versus: front("claimVersus"),
    facts: rowFacts(here),
    unit: beat.unit,
  };
  return { beat, rows, points, geo, claim, titles, limits: [beat.limits].flat(), reading: [beat.reading].flat() };
}


/** The alt is read aloud in the title's place: it may not state a figure the title could not (TUNE.md H3), nor count
 * more places than the map draws (sealed2-fr-europe-lowest run 11: 236, every row of data.json, over 63 places). */
export function assertAltsDrawn(alt, readings, what, values, percent = false, dataPath = undefined, held = undefined) {
  const recounted = recountAlt(alt, held, values.length);
  if (recounted !== alt && JSON.stringify(recounted) !== JSON.stringify(alt))
    console.log(`alt: ${[held].flat().filter((n) => Number.isInteger(n) && n > values.length).join(" or ")} counted every ${what.replace(/s$/, "")} the beat holds; the map draws ${values.length}, so the alt says ${values.length}`);
  for (const a of [recounted].flat().filter((x) => typeof x === "string"))
    assertHeadlineNumbersDrawn(a, readings, what, dataPath, { percent, field: "alt", counts: true, drawnCount: values.length });
  return recounted;
}

/**
 * A place's figure followed by the unit, its sign stated once: "40.5 %" and "% of seats held by women" read "40.5 % of
 * seats held by women" (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26: "40.5 % % of seats held by women").
 */
export function figureWithUnit(figure, unit) {
  if (!unit) return figure;
  const sign = String(unit).match(/^([^\p{L}\p{N}\s]+)\s*/u);
  return sign && figure.trimEnd().endsWith(sign[1]) ? `${figure.trimEnd()} ${unit.slice(sign[0].length)}` : `${figure} ${unit}`;
}

/**
 * The alt's count of every place the beat holds, once the map has left some out, is the count of the places it draws
 * (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26: "across 166 European countries" over a plate of 50).
 */
export function recountAlt(alt, held, drawn) {
  // Every row the beat held counts too, valued or not (sealed5-cc-latam-map, Qwen3.5-9B: 194 rows, fewer with a value).
  const counts = [held].flat().filter((n) => Number.isInteger(n) && n > drawn);
  if (!counts.length) return alt;
  const at = new RegExp(`(?<![\\d.,])(?:${[...new Set(counts)].join("|")})(?![\\d]|[.,]\\d)`, "g");
  return Array.isArray(alt) ? alt.map((a) => (typeof a === "string" ? a.replace(at, String(drawn)) : a)) : typeof alt === "string" ? alt.replace(at, String(drawn)) : alt;
}

/**
 * One row per place. A beat that keeps every year of data.json and blanks the value outside the one it maps has given
 * the same place once per year (sealed2-wp-europe-map, Qwen3.5-9B, 2026-11-26): an unreported row is not a mark, so
 * the place keeps its one reading. Two readings of one place are a choice the beat must make, named with the column.
 */
export function onePlaceRow(rows, table, takeaway) {
  const byKey = new Map();
  for (const r of rows) byKey.set(r.key, [...(byKey.get(r.key) ?? []), r]);
  const kept = oneYear(byKey, table, takeaway);
  if (kept) return kept;
  return [...byKey].map(([key, all]) => {
    const read = all.filter((r) => r.value !== null);
    // One reading written on every row of the place (its 2025 value on each year's row) is still one reading.
    const readings = [...new Set(read.map((r) => r.value))];
    if (readings.length <= 1) return read[0] ?? all[0];
    const year = (table?.columns ?? []).find((c) => /^(year|date|period|time)$/i.test(c.name))?.name;
    const asked = String(takeaway ?? "").match(/\b(1[89]\d\d|20\d\d)\b/)?.[1];
    const how = year
      ? ` — data.json holds a row per place and ${year}, so keep one ${year}${asked ? `, the takeaway's: .filter((row) => row[table.columns.findIndex((c) => c.name === "${year}")] === ${asked})` : ""}`
      : "";
    throw new Error(`${key} is drawn twice (${all[0].name}: ${readings.join(" and ")}): keep one row per place${how}`);
  });
}

/**
 * A beat that gives every year of data.json has not chosen a year; the kit keeps the takeaway's, else the latest, and a
 * place with no reading that year is unreported rather than shaded with another year's value (sealed4-el-world-map,
 * Qwen3.5-9B, 2026-11-29: refused for 15 minutes, the model never wrote the filter the refusal gave it).
 * Null when no place has two readings, or a reading's year cannot be read back from data.json.
 */
function oneYear(byKey, table, takeaway) {
  const readings = (all) => new Set(all.filter((r) => r.value !== null).map((r) => r.value));
  if (![...byKey.values()].some((all) => readings(all).size > 1)) return null;
  const cols = table?.columns ?? [];
  const yearCol = cols.findIndex((c) => /^(year|years|ann[ée]es?|jahr|año|anno|date|period|time)$/i.test(c.name));
  if (yearCol < 0 || !Array.isArray(table?.rows)) return null;
  const keyCols = (d, key) => d.some((cell, j) => j !== yearCol && String(cell) === String(key));
  const near = (a, b) => typeof a === "number" && Math.abs(a - Number(b)) < 1e-9;
  // data.json's value for a place in a year: the number cell of its row there that one of the beat's readings holds.
  const valueIn = (key, year, values) =>
    table.rows.filter((d) => d[yearCol] === year && keyCols(d, key)).flatMap((d) => d.filter((cell, j) => j !== yearCol && values.some((v) => near(cell, v))));
  const read = [...byKey].map(([key, all]) => [key, all.filter((r) => r.value !== null).map((r) => r.value)]);
  // Every reading must be one data.json holds for its place, else the beat computed it and the choice stays the beat's.
  if (read.some(([key, values]) => values.some((v) => !table.rows.some((d) => keyCols(d, key) && d.some((cell, j) => j !== yearCol && near(cell, v)))))) return null;
  const years = [...new Set(table.rows.filter((d) => [...byKey.keys()].some((key) => keyCols(d, key))).map((d) => d[yearCol]))];
  const asked = String(takeaway ?? "").match(/\b(1[89]\d\d|20\d\d)\b/)?.[1];
  const target = years.find((y) => String(y) === asked) ?? [...years].sort((a, b) => (a < b ? 1 : -1))[0];
  if (target === undefined) return null;
  return [...byKey].map(([key, all]) => {
    const value = valueIn(key, target, read.find(([k]) => k === key)[1])[0];
    return value === undefined ? { ...all[0], value: null } : all.find((r) => r.value !== null && near(value, r.value));
  });
}

/**
 * A count of the beat's own rows, written in its prose before the rows became one per place ("across ${rows.length}
 * countries" with a row per country and year: "across 15314 countries" under a map of 50, sealed2-wp-europe-map seeded,
 * 12B, 2026-11-26), is the number of places the map draws. Only a figure followed by a word for places counts them.
 */
const PLACES = "countries|country|places|nations|states|territories|economies|regions|départements|pays|nations|États|territoires|régions|Länder|Staaten|países|paesi";
/**
 * The standfirst's count, once the map has left places out: one row per place and year counted (rowCountSaid), or every
 * place the beat holds with a value — sealed2-fr-europe-lowest (12B, Osaurus, 2026-11-26) printed "238 European
 * countries" over a window of 61, the count the alt already gave (recountAlt).
 */
export function limitsCounted(texts, raw, held, rows) {
  const read = rows.filter((r) => r.value !== null).length;
  return recountAlt(rowCountSaid(texts, raw, rows.length), held, read);
}

export function rowCountSaid(texts, raw, drawn) {
  const grouped = formatNumber(null, raw);
  const forms = [...new Set([String(raw), grouped, grouped.replace(/,/g, " "), grouped.replace(/,/g, "\u202f"), grouped.replace(/,/g, "\u00a0")])];
  const said = new RegExp(`(?<![\\d.,])(?:${forms.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=\\s+(?:${PLACES})\\b)`, "giu");
  return raw === drawn ? texts : texts.map((t) => (typeof t === "string" ? t.replace(said, String(drawn)) : t));
}

/**
 * The map's labels at the title's decimals, then at one precision: the 12B europe-map printed "Iceland 46 %" beside
 * "Finland 45.5 %" (sealed2-wp-europe-map seeded, 2026-11-26).
 */
export function mapFormat(format, titles, values, breaks = []) {
  // The class key's breaks are printed together too, at the decimals any of them took as a place's value: the rerun's
  // key read "< 15 %", "15 % – 25.0 %", "≥ 45.0 %".
  return groupThousands(evenDecimals(evenDecimals(titleDecimals(format, titles, values), values), breaks), titles.flat());
}

/**
 * The frozen country shapes beside the beat (choropleth, dot map), or none. Given the rows' keys, a country whose
 * regions they name (CH-ZH, PL-MZ) is drawn as its regions (admin1.mjs).
 */
export function readShapes(here, keys = []) {
  const file = join(here, "shapes.geojson");
  return withRegions(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null, keys, here);
}

export const REPAIR = () => process.env.SPLASH_GESTURE_REPAIR === "1";

/**
 * A zoom prints its factor (no-let-camera-magnification), and the factor it prints is the one the camera takes: the
 * close-up's width against the whole map's. A note stating another factor (outside 15 %) is refused with the measured
 * one written in. `factorOf(gesture)` returns the camera's factor for that zoom.
 */
const MIN_ZOOM = 1.5;

export function assertZoomFactors(valid, factorOf) {
  valid.forEach((g, i) => {
    if (g.do !== "zoom") return;
    const factor = factorOf(g);
    // gx-choropleth scrolly (2026-11-22): places spread past the close-up's frame leave the camera at ×1, and printing
    // "×1" made a zoom that shows nothing closer. The marks change: the longest first run the camera does magnify.
    if (factor < MIN_ZOOM && (g.marks ?? []).length > 1) {
      const fits = g.marks.map((_, n) => g.marks.slice(0, g.marks.length - n)).find((m) => factorOf({ ...g, marks: m }) >= MIN_ZOOM);
      throw new GestureRefusal(`gestures[${i}].marks`, `these places spread so far the close-up stands only ×${Math.round(factor * 10) / 10} closer than the whole map, so the zoom shows nothing closer; zoom on fewer, neighbouring places${fits ? `: ${JSON.stringify(fits)}` : ""}`, fits ? { set: { index: i, field: "marks", value: fits } } : undefined);
    }
    const said = String(g.note ?? "").match(/[×x]\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?[×x]/);
    const n = said ? Number((said[1] ?? said[2]).replace(",", ".")) : NaN;
    if (Number.isFinite(n) && Math.abs(n - factor) <= factor * 0.15) return;
    const value = `×${factor >= 10 ? Math.round(factor) : Math.round(factor * 10) / 10}`;
    throw new GestureRefusal(`gestures[${i}].note`, `the zoom's camera stands ${value} closer than the whole map: print that factor (no-let-camera-magnification)`, {
      set: { index: i, field: "note", value: said ? String(g.note).replace(said[0], value) : value },
    });
  });
}
