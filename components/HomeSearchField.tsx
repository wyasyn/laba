import { GenreChip } from "@/components/ui/GenreChip";
import { GlassView } from "@/components/ui/GlassView";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { useTheme } from "@/lib/useTheme";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";

/**
 * The big search field on Home. It looks like an input but is a button: the
 * Search screen does the typing, with the keyboard already up.
 */
export function HomeSearchField({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  const router = useRouter();
  const { t } = useT();
  const { colors } = useTheme();

  return (
    <View onLayout={onLayout} className="px-6">
      <PressableScale
        onPress={() => router.push("/search")}
        scaleTo={0.98}
        accessibilityRole="search"
        accessibilityLabel={t("search.open")}
        style={styles.shadow}
      >
        <GlassView intensity={50} className="h-14 flex-row items-center gap-3 rounded-full px-5" style={styles.field}>
          <HugeiconsIcon icon={Search01Icon} size={20} color={colors.textSecondary} />
          <Text numberOfLines={1} className="flex-1 text-[16px] text-text-tertiary">
            {t("search.placeholder")}
          </Text>
        </GlassView>
      </PressableScale>
    </View>
  );
}

/** Popular genres under the search field. Each opens Search with that genre filled in. */
export function HomeGenreChips({ genres }: { genres: string[] }) {
  const router = useRouter();

  if (genres.length === 0) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {genres.map((genre) => (
        <GenreChip
          key={genre}
          genre={genre}
          onPress={() => router.push({ pathname: "/search", params: { q: genre } })}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    borderRadius: 999,
  },
  field: {
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
  chips: { gap: 8, paddingHorizontal: 24 },
});
