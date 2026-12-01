// Prints every string a beat module exports, as JSON [{ path, text }], plus every number its drawn tables carry, for the
// figure checks. A beat may print its own debug lines first (sealed5 LatAm Qwen: "Haiti found with key: HTI"), so the
// payload is the line after a marker no beat writes.
import { pathToFileURL } from "node:url";
import { drawnRowsOf, drawnValuesOf, stringsOf, STRINGS_MARK } from "./figure-attribution.ts";

const beat = (await import(pathToFileURL(process.argv[2]).href)).default;
process.stdout.write(`\n${STRINGS_MARK}\n${JSON.stringify({ strings: stringsOf(beat), values: drawnValuesOf(beat), rows: drawnRowsOf(beat) })}\n`);
