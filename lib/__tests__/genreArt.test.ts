import { genreArtKey } from "@/lib/genreArt";

const station = (categories: string[], type: "tv" | "radio" = "radio") => ({ categories, type });

describe("genreArtKey", () => {
  it.each([
    [["Christian"], "faith"],
    [["christian-gospel"], "faith"],
    [["Local News"], "news"],
    [["soccer"], "sports"],
    [["talkshow"], "talk"],
    [["classical"], "classical"],
    [["smooth jazz"], "jazz"],
    [["hiphop"], "hiphop"],
    [["deep house"], "dance"],
    [["indie pop"], "rock"],
    [["afro-pop"], "african"],
    [["kadongo kamu"], "african"],
    [["classic hits"], "retro"],
    [["80s"], "retro"],
    [["top 40"], "pop"],
    [["comedy"], "entertainment"],
    [["general"], "music"],
  ])("%j -> %s", (categories, key) => {
    expect(genreArtKey(station(categories))).toBe(key);
  });

  it("uses the first category that matches", () => {
    expect(genreArtKey(station(["🪷🌸", "jazz", "news"]))).toBe("jazz");
  });

  it("falls back to TV or radio", () => {
    expect(genreArtKey(station([], "tv"))).toBe("tv");
    expect(genreArtKey(station(["the promise"], "radio"))).toBe("radio");
  });
});
