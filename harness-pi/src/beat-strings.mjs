// Prints every string a beat module exports, as JSON [{ path, text }], for the figure-attribution check.
import { pathToFileURL } from "node:url";
import { stringsOf } from "./figure-attribution.ts";

const beat = (await import(pathToFileURL(process.argv[2]).href)).default;
process.stdout.write(JSON.stringify(stringsOf(beat)));
