/**
 * Station categories as the apps show them: genres and topics only.
 *
 * Radio Browser tags mix genres with places ("ug", "tanzania", "ciudad de méxico"),
 * languages ("hindi", "swahili"), technical notes ("320kbps", "cd") and broadcaster
 * names ("orf", "mediaset"). The apps already filter by country and language, so those
 * tags only add noise to the category lists. This drops them and merges spellings of the
 * same category ("80's", "1980s" -> "80s").
 *
 * Standalone use, to clean catalog files in place:
 *   node station-builder/categories.js path/to/stations.json [...]
 */

import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const TWO_LETTER_CODES = [...LETTERS].flatMap((a) => [...LETTERS].map((b) => a + b));

/** Names of `type` ("region" or "language") for every two-letter code Intl knows. */
function displayNames(type) {
  const names = new Intl.DisplayNames("en", { type, fallback: "none" });
  const out = new Set();
  for (const code of TWO_LETTER_CODES) {
    try {
      const name = names.of(type === "region" ? code.toUpperCase() : code);
      if (name) out.add(name.toLowerCase());
    } catch {
      // not a valid code for this type
    }
  }
  return out;
}

/** Words that are both a language or place name and a genre: always kept. */
const GENRES_TOO = new Set(["latin", "country", "soul", "folk"]);

const PLACES = new Set([
  ...displayNames("region"),
  "africa", "east africa", "west africa", "europe", "asia", "world", "international",
  "democratic-republic-of-the-congo", "drc", "dr congo",
  "kampala", "entebbe", "jinja", "gulu", "mbarara", "masaka", "nairobi", "mombasa",
  "dar es salaam", "kigali", "ciudad de méxico", "cdmx", "mexico city",
]);

const LANGUAGES = new Set([
  ...displayNames("language"),
  "luganda", "kiswahili", "español", "deutsch", "français", "english uk", "english us",
]);

/** Tags that describe the stream or the broadcaster, not what plays. */
const NOISE = new Set([
  "cd", "bi", "hd", "fm", "am", "radio", "online", "online radio", "internet radio", "webradio",
  "web radio", "live", "stream", "streaming", "station", "music radio", "free", "aac", "mp3",
  "orf", "mediaset", "acir", "acir online", "iheart", "iheartradio",
]);

/** Different spellings of one category. */
const SAME_AS = {
  "1950s": "50s", "50's": "50s",
  "1960s": "60s", "60's": "60s",
  "1970s": "70s", "70's": "70s", "70er": "70s",
  "1980s": "80s", "80's": "80s", "80er": "80s",
  "1990s": "90s", "90's": "90s", "90er": "90s",
  "00s": "2000s", "00's": "2000s",
  "pop music": "pop",
  "rock music": "rock",
  "classical music": "classical",
  "gospel music": "gospel",
  "jazz music": "jazz",
  "african music": "african",
  "j-pop": "jpop",
  "k-pop": "kpop",
  "top40": "top 40",
  "sport": "sports",
  "hip hop": "hiphop", "hip-hop": "hiphop",
  "r&b": "rnb", "r'n'b": "rnb",
  "newstalk": "news talk", "news/talk": "news talk", "news-talk": "news talk",
  "christian music": "christian",
  "religion": "religious",
  "islam": "islamic",
};

/** One category as the apps show it, or null when it is a place, language or noise. */
export function cleanCategory(raw) {
  const tag = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!tag) return null;
  // A bare decade year ("1980", "2000") is the decade.
  const decade = /^(19[5-9]0|2000)$/.test(tag) ? (tag === "2000" ? "2000s" : `${tag.slice(2)}s`) : null;
  const merged = decade ?? SAME_AS[tag] ?? tag;
  if (GENRES_TOO.has(merged)) return merged;
  // Country and language codes ("ug", "ke", "en"), bitrates and bare numbers.
  if (merged.length <= 2) return null;
  if (/^\d+\s*(k|kbps|kbit|kbit\/s)?$/.test(merged)) return null;
  if (/\d+\s*kbps/.test(merged)) return null;
  if (PLACES.has(merged) || LANGUAGES.has(merged) || NOISE.has(merged)) return null;
  return merged;
}

/** Cleaned, merged and de-duplicated, in the original order. */
export function cleanCategories(categories) {
  const out = [];
  for (const c of categories ?? []) {
    const clean = cleanCategory(c);
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}

// Standalone: clean catalog files in place.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("Usage: node categories.js <stations.json> [...]");
    process.exit(1);
  }
  for (const file of files) {
    const stations = JSON.parse(readFileSync(file, "utf8"));
    for (const s of stations) s.categories = cleanCategories(s.categories);
    writeFileSync(file, JSON.stringify(stations, null, 2) + "\n");
    console.log(`  Cleaned ${file}`);
  }
}
