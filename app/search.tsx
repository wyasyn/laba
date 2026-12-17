import { EmptyState } from "@/components/EmptyState";
import { HomeBackdrop } from "@/components/HomeBackdrop";
import { NO_FILTERS, StationFilterButton } from "@/components/StationFilterButton";
import { useGridColumns, useStationGrid } from "@/components/StationList";
import { FilterChips } from "@/components/ui/FilterChips";
import { GENRE_COLORS, GenreCard } from "@/components/ui/GenreCard";
import { IconButton } from "@/components/ui/IconButton";
import { Text } from "@/components/ui/Text";
import { RADIUS } from "@/constants/theme";
import { useT } from "@/lib/i18n";
import { duration, haptic } from "@/lib/motion";
import type { Station, StationType } from "@/lib/schemas";
import { hasCategory, matchesFilters, matchesQuery, topCategories, type StationFilters } from "@/lib/search";
import { useDebounce } from "@/lib/useDebounce";
import { useTheme } from "@/lib/useTheme";
import { useStationStore } from "@/stores/useStationStore";
import { ArrowLeft01Icon, Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import Animated, {
  Extrapolation,
  FadeIn,
  ZoomIn,
  ZoomOut,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

const AnimatedFlashList = Animated.createAnimatedComponent(FlashList<Station>);

const TYPES: StationType[] = ["tv", "radio"];
const GENRE_COUNT = 12;

const FIELD_HEIGHT = 52;
/** The large "Search" title and the gap under it. */
const TITLE_HEIGHT = 56;
/** Space under the pinned field before the results start. */
const BAR_GAP = 12;
const SIDE = 24;
/** Back button (40) plus its gaps, which the field makes room for once pinned. */
const BACK_SLOT = 16 + 40 + 12;
/** Over this much scroll before pinning, the field slides aside for the back button. */
const SLIDE_DISTANCE = 48;

const ON_PHOTO = {
  textShadowColor: "rgba(0,0,0,0.35)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 8,
} as const;

/** Light status bar while the photo is behind it; only for the focused screen. */
function SearchStatusBar({ overPhoto }: { overPhoto: boolean }) {
  const isFocused = useIsFocused();
  return isFocused && overPhoto ? <StatusBar style="light" /> : null;
}

/**
 * Search across both TV and radio. Opens on a photo with the field part way
 * down and genre cards under it; once there is a query the field glides up
 * and pins to the top, with the results under it.
 */
export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { colors } = useTheme();
  const { columns, keyExtractor, renderItem } = useStationGrid();
  const genreColumns = Math.max(2, useGridColumns());
  const stations = useStationStore((s) => s.stations);
  const { t } = useT();
  const typeLabels: Record<string, string> = { tv: t("tabs.tv"), radio: t("tabs.radio") };

  // Home's genre chips open this screen with the genre already typed in.
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q ?? "");
  const [type, setType] = useState<StationType | null>(null);
  const [filters, setFilters] = useState<StationFilters>(NO_FILTERS);
  const debouncedQuery = useDebounce(query, 200);
  const hasQuery = query.trim().length > 0;
  const isSearching = debouncedQuery.trim().length > 0;

  // Layout. The field sits about a third of the way down the photo, and pins
  // just under the status bar.
  const fieldY = Math.round(Math.min(Math.max(windowHeight * 0.3, 200), 300)) + TITLE_HEIGHT;
  const pinnedTop = insets.top + 8;
  const pinOffset = fieldY - pinnedTop;
  // Tall enough that the genre heading sits in the photo's dark band and the
  // photo fades out behind the first rows of cards.
  const backdropHeight = 2 * (fieldY + FIELD_HEIGHT + BAR_GAP + 60);
  const minFooter = insets.bottom + 24;

  const genres = useMemo(() => {
    const names = topCategories(stations, GENRE_COUNT);
    // An even count keeps the last row of the grid full.
    const shown = names.slice(0, names.length - (names.length % genreColumns));
    return shown.map((genre, i) => ({
      genre,
      color: GENRE_COLORS[i % GENRE_COLORS.length],
      // A station with a logo makes the best corner art; featured ones first.
      station:
        stations.find((s) => s.logo && s.isFeatured && hasCategory(s, genre)) ??
        stations.find((s) => s.logo && hasCategory(s, genre)),
    }));
  }, [stations, genreColumns]);

  const matched = useMemo(
    () =>
      isSearching
        ? stations.filter((s) => matchesQuery(s, debouncedQuery) && matchesFilters(s, filters))
        : [],
    [stations, debouncedQuery, isSearching, filters],
  );

  const counts = useMemo(() => {
    const out: Record<string, number> = { "": matched.length };
    for (const t of TYPES) out[t] = matched.filter((s) => s.type === t).length;
    return out;
  }, [matched]);

  const results = useMemo(
    () => (type === null ? matched : matched.filter((s) => s.type === type)),
    [matched, type],
  );

  // Scroll.
  const listRef = useRef<FlashListRef<Station>>(null);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  const [overPhoto, setOverPhoto] = useState(true);
  useAnimatedReaction(
    () => scrollY.get() < pinOffset - 4,
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setOverPhoto, next);
    },
    [pinOffset],
  );

  // Typing glides the field up to the top so the results have the room under
  // it; clearing the query brings the photo back.
  // The footer also re-runs this: with a query passed in from Home, the list
  // is only long enough to scroll once the results have laid out.
  const [footer, setFooter] = useState(minFooter);
  useEffect(() => {
    if (hasQuery) {
      if (scrollY.get() < pinOffset) listRef.current?.scrollToOffset({ offset: pinOffset, animated: true });
    } else {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [hasQuery, pinOffset, scrollY, footer]);

  // With only a few results the list is too short to scroll the field up to
  // its pinned place, so the footer makes up the difference.
  const onContentSizeChange = (_: number, height: number) => {
    const body = height - footer;
    const needed = Math.max(minFooter, Math.ceil(pinOffset + windowHeight - body));
    if (Math.abs(needed - footer) > 1) setFooter(needed);
  };

  // The real field floats above the list so it can pin; the list header keeps its room.
  const fieldStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    const left = interpolate(y, [pinOffset - SLIDE_DISTANCE, pinOffset], [SIDE, BACK_SLOT], Extrapolation.CLAMP);
    return {
      left,
      transform: [{ translateY: Math.max(fieldY - y, pinnedTop) }],
    };
  });

  // The photo is gone by the time the field pins, so results sit on the page.
  const photoStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [pinOffset - 140, pinOffset], [1, 0], Extrapolation.CLAMP),
  }));

  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [pinOffset - 24, pinOffset], [0, 1], Extrapolation.CLAMP),
  }));

  const selectGenre = (genre: string) => {
    Keyboard.dismiss();
    setQuery(genre);
  };

  const header = (
    <View>
      <Animated.View pointerEvents="none" style={[styles.photo, { height: backdropHeight }, photoStyle]}>
        <HomeBackdrop scrollY={scrollY} source={BACKDROP} height={backdropHeight} />
      </Animated.View>
      <View style={{ height: fieldY - TITLE_HEIGHT }} />
      <View style={{ height: TITLE_HEIGHT }} className="px-6">
        <Text
          accessibilityRole="header"
          className="text-[32px] font-bold leading-[40px] tracking-tight text-white"
          style={ON_PHOTO}
        >
          {t("search.title")}
        </Text>
      </View>
      <View style={{ height: FIELD_HEIGHT + BAR_GAP }} />

      {isSearching ? (
        <View className="pb-3">
          <FilterChips
            options={TYPES}
            labels={typeLabels}
            allLabel={t("filters.all")}
            selected={type}
            onSelect={(next) => setType(next as StationType | null)}
            counts={counts}
            trailing={<StationFilterButton stations={stations} value={filters} onChange={setFilters} />}
          />
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(duration.base)} className="px-6 pt-5">
          <Text className="mb-4 text-[18px] font-bold tracking-tight text-white" style={ON_PHOTO}>
            {t("search.browseByGenre")}
          </Text>
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -6 }}>
            {genres.map((g) => (
              <View key={g.genre} style={{ width: `${100 / genreColumns}%`, padding: 6 }}>
                <GenreCard genre={g.genre} color={g.color} station={g.station} onPress={selectGenre} />
              </View>
            ))}
          </View>
        </Animated.View>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <SearchStatusBar overPhoto={overPhoto} />
      <AnimatedFlashList
        ref={listRef}
        data={results}
        key={columns}
        keyExtractor={keyExtractor}
        numColumns={columns}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isSearching ? <EmptyState message={t("search.noMatch", { query: debouncedQuery.trim() })} /> : null
        }
        ListFooterComponent={<View style={{ height: footer }} />}
        onContentSizeChange={onContentSizeChange}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        maintainVisibleContentPosition={{ disabled: true }}
      />

      {/* Page-coloured bar behind the pinned field, so results scroll under it. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bar,
          { height: pinnedTop + FIELD_HEIGHT + BAR_GAP, backgroundColor: colors.background },
          barStyle,
        ]}
      />

      <Animated.View style={[styles.field, fieldStyle]}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          autoFocus={!q}
          placeholder={t("search.placeholder")}
          clearLabel={t("search.clear")}
        />
      </Animated.View>

      <View style={[styles.back, { top: pinnedTop + (FIELD_HEIGHT - 40) / 2 }]}>
        <IconButton
          icon={ArrowLeft01Icon}
          variant={overPhoto ? "glass" : "surface"}
          onPress={() => router.back()}
          accessibilityLabel={t("common.goBack")}
        />
      </View>
    </View>
  );
}

const BACKDROP = require("@/assets/images/search/backdrop.jpg");

/** A plain white pill, in both themes: it reads on the photo and on the page. */
function SearchField({
  value,
  onChangeText,
  autoFocus,
  placeholder,
  clearLabel,
}: {
  value: string;
  onChangeText: (text: string) => void;
  autoFocus: boolean;
  placeholder: string;
  clearLabel: string;
}) {
  return (
    <View style={styles.input}>
      <HugeiconsIcon icon={Search01Icon} size={22} color="#171717" />
      <TextInput
        className="ml-3 h-full flex-1 font-sans text-[16px]"
        // Android adds vertical padding and font padding that clip the text.
        style={{ color: "#0A0A0A", paddingVertical: 0, includeFontPadding: false, textAlignVertical: "center" }}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#6B6B6B"
        selectionColor="#171717"
        cursorColor="#171717"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        autoFocus={autoFocus}
        accessibilityRole="search"
      />
      {value.length > 0 ? (
        <Animated.View entering={ZoomIn.duration(duration.fast)} exiting={ZoomOut.duration(duration.fast)}>
          <Pressable
            onPress={() => {
              haptic.select();
              onChangeText("");
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            className="h-7 w-7 items-center justify-center rounded-full"
            style={{ backgroundColor: "#EDEDED" }}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={14} color="#404040" />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { position: "absolute", top: 0, left: 0, right: 0 },
  bar: { position: "absolute", top: 0, left: 0, right: 0 },
  field: { position: "absolute", top: 0, right: SIDE },
  back: { position: "absolute", left: 16 },
  input: {
    height: FIELD_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    borderCurve: "continuous",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
