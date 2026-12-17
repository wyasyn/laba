import { StationArtwork } from "@/components/StationArtwork";
import { RADIUS } from "@/constants/theme";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/motion";
import type { Station } from "@/lib/schemas";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

/**
 * Card fills for the genre grid. Deep and saturated so white text reads on
 * all of them, in both themes. Picked by position, so neighbours never match.
 */
export const GENRE_COLORS = [
  "#D84A1B", // ember
  "#3047A8", // cobalt
  "#7D4BE8", // violet
  "#1F7A5A", // pine
  "#D3285F", // raspberry
  "#B8640F", // amber
  "#2F8F2F", // grass
  "#8C1EB5", // plum
  "#0E7490", // teal
  "#C2410C", // rust
  "#4338CA", // indigo
  "#BE185D", // magenta
] as const;

export const GENRE_CARD_HEIGHT = 104;
const ART_SIZE = 72;

/**
 * A colour card for one genre: its name top left and the logo of a station
 * from that genre tipped into the bottom-right corner. Runs a search for the
 * genre when pressed.
 */
export const GenreCard = memo(function GenreCard({
  genre,
  color,
  station,
  onPress,
}: {
  genre: string;
  color: string;
  /** A station from this genre, shown as the corner artwork. */
  station?: Station;
  onPress: (genre: string) => void;
}) {
  const { t } = useT();

  return (
    <PressableScale
      onPress={() => {
        haptic.select();
        onPress(genre);
      }}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={t("search.searchFor", { term: genre })}
      style={[styles.card, { backgroundColor: color }]}
    >
      {/* A soft sheen from the top left, so the flat fill has some depth. */}
      <View style={styles.sheen} />
      {station ? (
        <View style={styles.art}>
          <StationArtwork station={station} variant="tile" size={ART_SIZE} />
        </View>
      ) : null}
      <Text numberOfLines={2} className="text-[17px] font-bold capitalize leading-[22px] text-white" style={styles.label}>
        {genre}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    height: GENRE_CARD_HEIGHT,
    borderRadius: RADIUS.card,
    borderCurve: "continuous",
    overflow: "hidden",
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  sheen: {
    position: "absolute",
    top: -GENRE_CARD_HEIGHT,
    left: -40,
    width: GENRE_CARD_HEIGHT * 2,
    height: GENRE_CARD_HEIGHT * 2,
    borderRadius: GENRE_CARD_HEIGHT,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  art: {
    position: "absolute",
    right: -10,
    bottom: -8,
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: RADIUS.tile,
    borderCurve: "continuous",
    overflow: "hidden",
    transform: [{ rotate: "25deg" }],
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  label: { maxWidth: "72%" },
});
