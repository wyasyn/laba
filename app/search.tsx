import { EmptyState } from "@/components/EmptyState";
import { HomeBackdrop } from "@/components/HomeBackdrop";
import { StationFilterButton } from "@/components/StationFilterButton";
import { useGridColumns, useStationGrid } from "@/components/StationList";
import { FilterChips } from "@/components/ui/FilterChips";
import { GENRE_COLORS, GenreCard } from "@/components/ui/GenreCard";
import { IconButton } from "@/components/ui/IconButton";
import { Text } from "@/components/ui/Text";
import { RADIUS } from "@/constants/theme";
import { useT } from "@/lib/i18n";
import { duration, haptic } from "@/lib/motion";
import type { Station, StationType } from "@/lib/schemas";
import type { SharedValue } from "react-native-reanimated";
import {
  activeFilterCount,
  hasCategory,
  matchesFilters,
  matchesQuery,
  topCategories,
  type StationFilters,
} from "@/lib/search";
import { useDebounce } from "@/lib/useDebounce";
import { useTransitionDone } from "@/lib/useTransitionDone";
import { useTheme } from "@/lib/useTheme";
import { useStationStore } from "@/stores/useStationStore";
import { ArrowLeft01Icon, Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { memo, useCallback, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputInstance,
} from "react-native";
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
  // The open animation gets the frames to itself: the keyboard and the genre
  // grid wait until it has finished.
  const settled = useTransitionDone();

  // Home's filter sheet opens this screen with its filters already on.
  const params = useLocalSearchParams<{ q?: string; genre?: string; country?: string; language?: string }>();
  const { q } = params;
  const [query, setQuery] = useState(q ?? "");
  const [type, setType] = useState<StationType | null>(null);
  const [filters, setFilters] = useState<StationFilters>(() => ({
    genre: params.genre ?? null,
    country: params.country ?? null,
    language: params.language ?? null,
  }));
  const debouncedQuery = useDebounce(query, 200);
  // Filters alone are enough to show results: "all news stations" needs no text.
  const filtered = activeFilterCount(filters) > 0;
  const hasQuery = query.trim().length > 0 || filtered;
  const isSearching = debouncedQuery.trim().length > 0 || filtered;
  // Opened with a search already set up, so the keyboard stays down.
  const openedWithSearch = !!(q || params.genre || params.country || params.language);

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

  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [pinOffset - 24, pinOffset], [0, 1], Extrapolation.CLAMP),
  }));

  const selectGenre = useCallback((genre: string) => {
    Keyboard.dismiss();
    setQuery(genre);
  }, []);

  const onSelectType = useCallback((next: string | null) => setType(next as StationType | null), []);

  // Focus once the screen is in place: the keyboard sliding up during the
  // open animation is what made it stutter.
  const inputRef = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (settled && !openedWithSearch) inputRef.current?.focus();
    // Only on arrival: later filter changes shouldn't pull the keyboard up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  // A memoised header, so each keystroke re-renders only the field and not the
  // photo or the genre grid.
  const header = (
    <SearchHeader
      scrollY={scrollY}
      backdropHeight={backdropHeight}
      fieldY={fieldY}
      pinOffset={pinOffset}
      isSearching={isSearching}
      showGenres={settled}
      genres={genres}
      genreColumns={genreColumns}
      onSelectGenre={selectGenre}
      stations={stations}
      type={type}
      onSelectType={onSelectType}
      counts={counts}
      filters={filters}
      onChangeFilters={setFilters}
    />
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
          isSearching ? (
            debouncedQuery.trim() ? (
              <EmptyState message={t("search.noMatch", { query: debouncedQuery.trim() })} />
            ) : (
              <EmptyState />
            )
          ) : null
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
          inputRef={inputRef}
          value={query}
          onChangeText={setQuery}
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

type Genre = { genre: string; color: string; station?: Station };

/** Photo, title and genre grid (or the result filters) above the results. */
const SearchHeader = memo(function SearchHeader({
  scrollY,
  backdropHeight,
  fieldY,
  pinOffset,
  isSearching,
  showGenres,
  genres,
  genreColumns,
  onSelectGenre,
  stations,
  type,
  onSelectType,
  counts,
  filters,
  onChangeFilters,
}: {
  scrollY: SharedValue<number>;
  backdropHeight: number;
  fieldY: number;
  pinOffset: number;
  isSearching: boolean;
  /** False while the screen animates in; the grid mounts after. */
  showGenres: boolean;
  genres: Genre[];
  genreColumns: number;
  onSelectGenre: (genre: string) => void;
  stations: Station[];
  type: StationType | null;
  onSelectType: (next: string | null) => void;
  counts: Record<string, number>;
  filters: StationFilters;
  onChangeFilters: (next: StationFilters) => void;
}) {
  const { t } = useT();

  // The photo is gone by the time the field pins, so results sit on the page.
  const photoStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [pinOffset - 140, pinOffset], [1, 0], Extrapolation.CLAMP),
  }));

  const typeLabels = useMemo<Record<string, string>>(
    () => ({ tv: t("tabs.tv"), radio: t("tabs.radio") }),
    [t],
  );

  return (
    <View>
      <Animated.View pointerEvents="none" style={[styles.photo, { height: backdropHeight }, photoStyle]}>
        {/* No fade on the photo: the screen itself fades in, and a second fade read as slow loading. */}
        <HomeBackdrop scrollY={scrollY} source={BACKDROP} height={backdropHeight} transition={0} />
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
            onSelect={onSelectType}
            counts={counts}
            trailing={<StationFilterButton stations={stations} value={filters} onChange={onChangeFilters} />}
          />
        </View>
      ) : showGenres ? (
        <Animated.View entering={FadeIn.duration(duration.base)} className="px-6 pt-5">
          <Text className="mb-4 text-[18px] font-bold tracking-tight text-white" style={ON_PHOTO}>
            {t("search.browseByGenre")}
          </Text>
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -6 }}>
            {genres.map((g) => (
              <View key={g.genre} style={{ width: `${100 / genreColumns}%`, padding: 6 }}>
                <GenreCard genre={g.genre} color={g.color} station={g.station} onPress={onSelectGenre} />
              </View>
            ))}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
});

/** A plain white pill, in both themes: it reads on the photo and on the page. */
function SearchField({
  inputRef,
  value,
  onChangeText,
  placeholder,
  clearLabel,
}: {
  inputRef: RefObject<TextInputInstance | null>;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  clearLabel: string;
}) {
  return (
    <View style={styles.input}>
      <HugeiconsIcon icon={Search01Icon} size={22} color="#171717" />
      <TextInput
        ref={inputRef}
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
