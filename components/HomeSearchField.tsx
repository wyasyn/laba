import { FilterSheet, NO_FILTERS } from "@/components/StationFilterButton";
import { GlassView } from "@/components/ui/GlassView";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import type { StationFilters } from "@/lib/search";
import { useTheme } from "@/lib/useTheme";
import { useStationStore } from "@/stores/useStationStore";
import { FilterHorizontalIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";

const FIELD_HEIGHT = 56;
const BUTTON_SIZE = 44;

/**
 * The big search field on Home. It looks like an input but is a button: the
 * Search screen does the typing, with the keyboard already up. The round
 * button at its end opens the filter sheet; its choices open Search with
 * those filters on.
 */
export function HomeSearchField({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  const router = useRouter();
  const { t } = useT();
  const { colors } = useTheme();
  const stations = useStationStore((s) => s.stations);
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<StationFilters>(NO_FILTERS);

  const showResults = () => {
    setOpen(false);
    const params: Record<string, string> = {};
    if (filters.genre) params.genre = filters.genre;
    if (filters.country) params.country = filters.country;
    if (filters.language) params.language = filters.language;
    router.push({ pathname: "/search", params });
    // Home only launches the search; the filters live on in Search from here.
    setFilters(NO_FILTERS);
  };

  return (
    <View onLayout={onLayout} className="px-6">
      <View style={styles.shadow}>
        <GlassView intensity={50} className="flex-row items-center rounded-full" style={styles.field}>
          {/* Side by side with the filter button (not wrapping it), so each is its own target. */}
          <Pressable
            onPress={() => router.push("/search")}
            accessibilityRole="search"
            accessibilityLabel={t("search.open")}
            style={({ pressed }) => [styles.input, { opacity: pressed ? 0.6 : 1 }]}
          >
            <HugeiconsIcon icon={Search01Icon} size={20} color={colors.textSecondary} />
            <Text numberOfLines={1} className="flex-1 text-[16px] text-text-tertiary">
              {t("search.placeholder")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setOpen(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("filters.open")}
            style={({ pressed }) => [styles.button, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}
          >
            <HugeiconsIcon icon={FilterHorizontalIcon} size={20} color={colors.onPrimary} />
          </Pressable>
        </GlassView>
      </View>

      <FilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        onConfirm={showResults}
        stations={stations}
        value={filters}
        onChange={setFilters}
      />
    </View>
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
    height: FIELD_HEIGHT,
    overflow: "hidden",
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
  input: {
    flex: 1,
    height: FIELD_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 20,
    paddingRight: 8,
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    marginRight: (FIELD_HEIGHT - BUTTON_SIZE) / 2,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
