/**
 * One accent colour per station logo, so the apps can tint each tile instead of showing
 * every station on the same grey. Computed here once (the apps never decode logos for
 * colour) and cached by logo URL in logo-colors.json, published next to stations.json.
 *
 * Only clearly coloured logos get a colour: a black, white or grey logo keeps the neutral
 * tile, which looks better than a muddy tint.
 *
 * Standalone use, to add colours to a catalog file in place:
 *   node station-builder/logoColor.js path/to/stations.json [path/to/other.json ...]
 */

import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import sharp from "sharp";

const FETCH_TIMEOUT_MS = 10000;
const MAX_LOGO_BYTES = 4 * 1024 * 1024;
/** Logos are sampled at this size; plenty for a dominant colour. */
const SAMPLE_SIZE = 40;
/** Hue buckets of 20 degrees. */
const HUE_BUCKETS = 18;
/** Share of the visible pixels that must be colourful before a logo counts as coloured. */
const MIN_COLOURFUL_SHARE = 0.08;

const USER_AGENT = "Laba/1.0 (github.com/wyasyn/laba)";

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

const hex = (n) => Math.round(n).toString(16).padStart(2, "0");

/** The dominant clearly coloured hue of an RGBA pixel buffer, as #rrggbb, or undefined. */
export function dominantColour(rgba) {
  const buckets = Array.from({ length: HUE_BUCKETS }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
  let visible = 0;
  let colourful = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b, a] = [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
    if (a < 200) continue;
    visible++;
    const [h, s, l] = rgbToHsl(r, g, b);
    if (s < 0.35 || l < 0.18 || l > 0.82) continue;
    colourful++;
    const bucket = buckets[Math.floor(h / (360 / HUE_BUCKETS)) % HUE_BUCKETS];
    // Saturated pixels count more, so a bold brand colour beats a pastel wash.
    const w = s;
    bucket.weight += w;
    bucket.r += r * w;
    bucket.g += g * w;
    bucket.b += b * w;
  }

  if (visible === 0 || colourful / visible < MIN_COLOURFUL_SHARE) return undefined;
  const best = buckets.reduce((a, b) => (b.weight > a.weight ? b : a));
  return `#${hex(best.r / best.weight)}${hex(best.g / best.weight)}${hex(best.b / best.weight)}`;
}

/** Downloads a logo and returns its colour, or undefined when it is neutral or unreadable. */
export async function logoColour(url) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return undefined;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_LOGO_BYTES) return undefined;
    const { data } = await sharp(buffer, { failOn: "none", density: 72 })
      .resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: "inside" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return dominantColour(data);
  } catch {
    return undefined;
  }
}

/**
 * Sets `color` on every station with a logo. `cache` maps logo URL to its colour, or null
 * for a neutral or unreadable logo; known URLs are not downloaded again. New results are
 * added to the cache, which the caller can save for the next run.
 */
export async function addLogoColours(stations, cache = new Map(), concurrency = 16) {
  const todo = [];
  for (const station of stations) {
    delete station.color;
    if (station.logo && !cache.has(station.logo)) todo.push(station.logo);
  }
  const urls = [...new Set(todo)];

  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      cache.set(url, (await logoColour(url)) ?? null);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));

  for (const station of stations) {
    const colour = station.logo ? cache.get(station.logo) : null;
    if (colour) station.color = colour;
  }

  const coloured = stations.filter((s) => s.color).length;
  console.log(
    `  Logo colours: ${coloured}/${stations.length} stations coloured, ${urls.length} logos downloaded`
  );
  return cache;
}

// Standalone: annotate catalog files in place.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("Usage: node logoColor.js <stations.json> [...]");
    process.exit(1);
  }
  const cache = new Map();
  for (const file of files) {
    const stations = JSON.parse(readFileSync(file, "utf8"));
    await addLogoColours(stations, cache);
    writeFileSync(file, JSON.stringify(stations, null, 2) + "\n");
    console.log(`  Wrote ${file}`);
  }
}
