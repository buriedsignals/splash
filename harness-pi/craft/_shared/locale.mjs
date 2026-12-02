// The ONE place a beat's language is chosen (R14). A kit or worked example never names a language tag: it asks
// localeOf(import.meta.dirname) and formats with what comes back. The order is the story's STORYBOARD.md
// `language:`, then the newsroom's first `languages:` in NEWSROOM.md, then the page's own language the caller names
// (a worked example in place, with no story around it), then English.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const frontOf = (file) => (existsSync(file) ? (readFileSync(file, "utf8").split("---")[1] ?? "") : "");

const readable = (tag) => {
  if (!tag) return null;
  try {
    return Intl.getCanonicalLocales(tag)[0] ? tag : null;
  } catch {
    return null;
  }
};

/** STORYBOARD.md's `language:` (the page's <html lang>), or null when the storyboard is absent. */
export function storyLanguage(here) {
  if (!here) return null;
  return frontOf(join(here, "..", "..", "STORYBOARD.md")).match(/^language:\s*"?([A-Za-z_-]+)"?\s*$/m)?.[1] ?? null;
}

/** NEWSROOM.md's first `languages:` entry (the run root sits four folders above a beat), or null. */
export function newsroomLanguage(here) {
  if (!here) return null;
  const line = frontOf(join(here, "..", "..", "..", "..", "NEWSROOM.md")).match(/^languages?:\s*\[?\s*"?([A-Za-z_-]+)/m);
  return line?.[1] ?? null;
}

/** The language this beat prints numbers, dates and names in. `fallback` is the page's own language, if any. */
export function localeOf(here, fallback) {
  return readable(storyLanguage(here)) ?? readable(newsroomLanguage(here)) ?? readable(fallback) ?? "en";
}

export const formatNumber = (here, value, opts) => Number(value).toLocaleString(localeOf(here), opts);

export const formatDate = (here, date, opts) => new Intl.DateTimeFormat(localeOf(here), opts).format(date);

/** A country's name from its two-letter code, in the beat's language. */
export const countryName = (here, alpha2) => new Intl.DisplayNames([localeOf(here)], { type: "region" }).of(alpha2);

/** The month's name, `month` counted from 0 (January) as Date counts it. */
export const monthName = (here, month, style = "long") =>
  new Intl.DateTimeFormat(localeOf(here), { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2000, month, 15)));
