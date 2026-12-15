import { StationTypeIcon } from "@/components/icons/StationTypeIcon";
import { StationArtwork } from "@/components/StationArtwork";
import { openStation } from "@/components/StationCard";
import { Equalizer } from "@/components/ui/Equalizer";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import type { Station } from "@/lib/schemas";
import { useTheme } from "@/lib/useTheme";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useRouter } from "expo-router";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

export const WIDE_CARD_WIDTH = 264;
export const WIDE_CARD_HEIGHT = 76;
const ART_SIZE = 60;

/**
 * A landscape station card: logo on the left, name and kind on the right. Used where a
 * row should show more stations in less height, like Jump back in and For you.
 */
export const StationWideCard = memo(function StationWideCard({ station }: { station: Station }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useT();
  const isOnAir = usePlayerStore((s) => s.currentStation?.id === station.id && s.status === "playing");
  const category = station.categories[0];
  const kind = t(station.type === "tv" ? "card.liveTv" : "card.radio");

  return (
    <PressableScale
      onPress={() => openStation(router, station)}
      accessibilityRole="button"
      accessibilityLabel={t(station.type === "tv" ? "card.playTv" : "card.playRadio", { name: station.name })}
      scaleTo={0.97}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: isOnAir ? colors.primary : colors.border,
            borderWidth: isOnAir ? 1.5 : StyleSheet.hairlineWidth,
          },
        ]}
      >
        <View style={styles.art}>
          <StationArtwork station={station} variant="tile" />
        </View>
        <View className="min-w-0 flex-1 justify-center">
          <Text numberOfLines={1} className="text-[15px] font-semibold leading-5 tracking-tight">
            {station.name}
          </Text>
          {isOnAir ? (
            <View className="mt-1 flex-row items-center gap-1.5">
              <Equalizer size={10} color={colors.primary} />
              <Text numberOfLines={1} className="text-[12px] font-semibold text-primary">
                {t("card.playing")}
              </Text>
            </View>
          ) : (
            <View className="mt-1 flex-row items-center gap-1.5">
              <StationTypeIcon type={station.type} size={13} color={colors.textTertiary} strokeWidth={2} />
              <Text numberOfLines={1} className="flex-1 text-[12px] font-medium leading-4 text-text-secondary">
                {category ? `${kind} · ${category.charAt(0).toUpperCase()}${category.slice(1)}` : kind}
              </Text>
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    width: WIDE_CARD_WIDTH,
    height: WIDE_CARD_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 20,
    borderCurve: "continuous",
  },
  art: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: 14,
    borderCurve: "continuous",
    overflow: "hidden",
  },
});
