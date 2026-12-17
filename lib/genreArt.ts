import type { Station } from "@/lib/schemas";

/**
 * Photos shown in place of a logo for stations that have none, picked by
 * genre. Credits are in assets/images/genres/CREDITS.md.
 */
const ART = {
  faith: require("@/assets/images/genres/faith.jpg"),
  news: require("@/assets/images/genres/news.jpg"),
  sports: require("@/assets/images/genres/sports.jpg"),
  talk: require("@/assets/images/genres/talk.jpg"),
  classical: require("@/assets/images/genres/classical.jpg"),
  jazz: require("@/assets/images/genres/jazz.jpg"),
  hiphop: require("@/assets/images/genres/hiphop.jpg"),
  dance: require("@/assets/images/genres/dance.jpg"),
  rock: require("@/assets/images/genres/rock.jpg"),
  country: require("@/assets/images/genres/country.jpg"),
  african: require("@/assets/images/genres/african.jpg"),
  retro: require("@/assets/images/genres/retro.jpg"),
  pop: require("@/assets/images/genres/pop.jpg"),
  entertainment: require("@/assets/images/genres/entertainment.jpg"),
  music: require("@/assets/images/genres/music.jpg"),
  radio: require("@/assets/images/genres/radio.jpg"),
  tv: require("@/assets/images/genres/tv.jpg"),
} as const;

export type GenreArtKey = keyof typeof ART;

/**
 * Which photo a category gets. Checked in order, so the specific groups come
 * before the broad ones: "afro-pop" is African, "classic hits" is retro.
 */
const RULES: [GenreArtKey, RegExp][] = [
  ["faith", /christ|gospel|relig|catholic|bible|worship|holiness|repentance|church|cristian|islam|muslim|quran/],
  ["news", /news|current affairs|politic|informations?\b/],
  ["sports", /sport|soccer|football/],
  ["talk", /talk|community|communautaire|public radio|culture|développement|environnement|education/],
  ["classical", /classical|opera|symphon|orchestra/],
  ["jazz", /jazz|swing|big band|soul|blues/],
  ["hiphop", /hip ?hop|\brap\b|urban|r&b|\brnb\b|trap/],
  ["dance", /dance|house|techno|edm|electro|club|trance/],
  ["rock", /rock|metal|indie|alternative|punk/],
  ["country", /country|folk|bluegrass/],
  ["african", /afro|africa|rumba|rhumba|kadongo|local music|world|tarab|\brai\b|arabic|reggae|bongo|zouk/],
  ["retro", /oldies|retro|classic hits|nostalgia|\d0s|\d0-е|19\d\d/],
  ["pop", /pop|hits|top 40|contemporary|chart/],
  ["entertainment", /entertain|comedy|humou?r|variety|divertissement|kids/],
  ["music", /music|müzik|general/],
];

/** The photo group for a station: its first category that matches, else TV or radio. */
export function genreArtKey(station: Pick<Station, "categories" | "type">): GenreArtKey {
  for (const raw of station.categories) {
    const category = raw.trim().toLowerCase();
    if (!category) continue;
    for (const [key, pattern] of RULES) {
      if (pattern.test(category)) return key;
    }
  }
  return station.type === "tv" ? "tv" : "radio";
}

/** The photo to show for a station without a logo. */
export function genreArt(station: Pick<Station, "categories" | "type">) {
  return ART[genreArtKey(station)];
}
