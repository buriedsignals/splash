// bun --preload target for beat renders: every JSON.parse of a data.json-shaped table names its rows (named-rows.mjs).
import { nameRows } from "./named-rows.mjs";

const parse = JSON.parse;
JSON.parse = function (text, reviver) {
  return nameRows(parse.call(JSON, text, reviver));
};
