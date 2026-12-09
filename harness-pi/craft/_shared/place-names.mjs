// A map row named only by its code: sealed6-ca-interprovincial-flow (gemma-4-12b, 2026-12-09) read the destination code
// column as the destination's name, and the video flow map labelled every province "CA-BC 22 k". A reader never sees a
// code where a place's name belongs: the map's own places name it (countries in the story's language).
import { placeNameIn } from "./country-names.mjs";
import { isSubdivision, readPlaces } from "./places.mjs";

// The beat fields that hold one { iso | key | code, name } per place.
const FIELDS = ["rows", "flows", "places", "sites", "hosts"];
const CODE = /^(?:[A-Z]{3}|[A-Z]{2}-[A-Z0-9]{1,3})$/;

const codeOf = (row) => row.iso ?? row.key ?? row.code;
const namedByCode = (row) => {
  const code = codeOf(row);
  if (typeof code !== "string" || !CODE.test(code)) return false;
  const name = row.name;
  return name === undefined || name === null || String(name).trim() === "" || String(name).trim().toUpperCase() === code;
};

/** Names, in place, every row of the beat's place fields that only its code names; says so once. */
export function namePlacesFromCodes(beat, here) {
  if (!beat || typeof beat !== "object") return;
  const owed = FIELDS.flatMap((f) => (Array.isArray(beat[f]) ? beat[f] : [])).filter((r) => r && typeof r === "object" && namedByCode(r));
  if (!owed.length) return;
  const geo = readPlaces(here, owed.map(codeOf));
  const nameOf = new Map(geo.features.map((f) => [f.properties?.iso, f.properties?.name]));
  const named = [];
  for (const row of owed) {
    const code = codeOf(row);
    const own = nameOf.get(code);
    if (!own) continue;
    row.name = isSubdivision(code) ? own : (placeNameIn(own, beat.lang ?? "en") ?? own);
    named.push(`${code} → ${row.name}`);
  }
  if (named.length)
    console.log(`NOTE — ${named.length} place(s) carried only their code as a name; the map names them: ${named.slice(0, 8).join(", ")}${named.length > 8 ? ` and ${named.length - 8} more` : ""}`);
}
