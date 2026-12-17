import { CompactHeader, COMPACT_BAR_HEIGHT, LargeTitle, useCollapsingHeader } from "@/components/ui/CollapsingHeader";
import { Chip } from "@/components/ui/Chip";
import { ShimmerGroup } from "@/components/ui/Shimmer";
import { HomeBackdrop, useHomeBackdropHeight } from "@/components/HomeBackdrop";
import { useTheme } from "@/lib/useTheme";
import type { Station, StationType } from "@/lib/schemas";
import { useT } from "@/lib/i18n";
import { countryName, genreName, languageName, matchesFilters, type StationFilters } from "@/lib/search";
import { useHideTabBarOnScroll } from "@/stores/useChromeStore";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ImageSource } from "expo-image";
import { useStationStore } from "@/stores/useStationStore";
import { FlashList, type FlashListRef, type ListRenderItemInfo } from "@shopify/flash-list";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState } from "./EmptyState";
import { HeaderActions } from "./HeaderActions";
import { RefreshIndicator } from "./RefreshIndicator";
import { SkeletonCard } from "./SkeletonCard";
import { NO_FILTERS, StationFilterButton } from "./StationFilterButton";
import { StationCard } from "./StationCard";

const AnimatedFlashList = Animated.createAnimatedComponent(FlashList<Station>);

interface StationListProps {
  type: StationType;
  title: string;
  subtitle: string;
  /** Photo behind the title. */
  backdrop: ImageSource | number;
}

/** Light status bar while the list is open over its photo; only when focused. */
function PhotoStatusBar({ overPhoto }: { overPhoto: boolean }) {
  const isFocused = useIsFocused();
  return isFocused && overPhoto ? <StatusBar style="light" /> : null;
}

/** Bottom padding so the last row clears the tab bar and the mini-player. */
export const LIST_BOTTOM_PADDING = 180;

const GRID_OUTER = 24;
const GRID_GAP = 16;

/** Two columns on phones, three on small tablets, four on large ones. */
export function useGridColumns() {
  const { width } = useWindowDimensions();
  return width >= 900 ? 4 : width >= 600 ? 3 : 2;
}

/**
 * Grid cell with even gutters (24 outside, 16 between) and equal card widths
 * for any column count: each cell pads by its column so the gaps line up.
 */
export function GridCell({ index, columns, children }: { index: number; columns: number; children: ReactNode }) {
  const column = index % columns;
  const padding = (2 * GRID_OUTER + (columns - 1) * GRID_GAP) / columns;
  const left = GRID_OUTER - column * (padding - GRID_GAP);
  return <View style={{ paddingLeft: left, paddingRight: padding - left, paddingBottom: 24 }}>{children}</View>;
}

/**
 * Columns, key and cell renderer for a FlashList grid of stations. The key
 * includes the column because GridCell pads by column, and FlashList doesn't
 * re-render a recycled cell when filtering only moves its item: a station
 * that changes column has to get a fresh cell.
 */
export function useStationGrid() {
  const columns = useGridColumns();
  const { width } = useWindowDimensions();
  // Matches GridCell's padding, so cards know their size before layout.
  const cardWidth = (width - 2 * GRID_OUTER - (columns - 1) * GRID_GAP) / columns;
  const keyExtractor = useCallback((item: Station, index: number) => `${item.id}:${index % columns}`, [columns]);
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Station>) => (
      <GridCell index={index} columns={columns}>
        <StationCard station={item} width={cardWidth} />
      </GridCell>
    ),
    [columns, cardWidth],
  );
  return { columns, keyExtractor, renderItem };
}

export function StationList({ type, title, subtitle, backdrop }: StationListProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const backdropHeight = useHomeBackdropHeight();
  const light = useTheme().resolved === "light";
  const { columns, keyExtractor, renderItem } = useStationGrid();
  const listRef = useRef<FlashListRef<Station>>(null);

  const isLoading = useStationStore((s) => s.isLoading);
  const refreshStations = useStationStore((s) => s.refreshStations);
  const sourceStations = useStationStore((s) => (type === "tv" ? s.tvStations : s.radioStations));

  const [filters, setFilters] = useState<StationFilters>(NO_FILTERS);

  // Where the results start in the scroll content, so a new filter can bring
  // the top of its results into view under the bar.
  const resultsY = useRef(0);
  const barBottom = insets.top + COMPACT_BAR_HEIGHT;

  const stations = useMemo(
    () => sourceStations.filter((s) => matchesFilters(s, filters)),
    [sourceStations, filters],
  );

  const showSkeleton = isLoading && sourceStations.length === 0;

  // The title sits lower than usual so the top of the photo shows above it,
  // and it hands off to the compact bar once it reaches the bar.
  const introSpacer = Math.round(windowHeight * 0.14);
  const handoff: [number, number] = [introSpacer + 24, introSpacer + 64];

  // Scrolling down slides the bar and the tab bar away so the grid gets the
  // whole screen; scrolling up brings them back.
  const { scrollY, hideY, onScroll } = useCollapsingHeader({
    hideDistance: COMPACT_BAR_HEIGHT,
    hideAfter: handoff[1],
  });
  useHideTabBarOnScroll(hideY, COMPACT_BAR_HEIGHT);

  // While the photo is behind the status bar and the header buttons, they use
  // light content. In light mode the photo fades to white, so that ends partway down.
  const [overPhoto, setOverPhoto] = useState(true);
  const threshold = light ? backdropHeight * 0.4 : handoff[1];
  useAnimatedReaction(
    () => scrollY.get() < threshold,
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setOverPhoto, next);
    },
    [threshold],
  );

  const changeFilters = (next: StationFilters) => {
    setFilters(next);
    // If the list was scrolled past the start of the results, bring it back
    // to just under the bar so the new results start in view.
    const offset = resultsY.current - barBottom;
    hideY.set(0);
    if (scrollY.get() > offset) {
      listRef.current?.scrollToOffset({ offset, animated: false });
    }
  };

  const header = (
    <View>
      <HomeBackdrop scrollY={scrollY} source={backdrop} height={backdropHeight} contentPosition="center" />
      <View style={{ height: introSpacer }} />
      <LargeTitle
        title={title}
        subtitle={subtitle}
        scrollY={scrollY}
        handoff={handoff}
        onPhoto
        accessory={<RefreshIndicator />}
      />
      <View
        onLayout={(e) => {
          resultsY.current = e.nativeEvent.layout.y;
        }}
        style={{ paddingBottom: 20 }}
      >
        <ActiveFilters value={filters} onChange={changeFilters} />
      </View>
      {showSkeleton ? (
        <ShimmerGroup>
          <View className="flex-row flex-wrap">
            {Array.from({ length: columns * 3 }).map((_, i) => (
              <View key={i} style={{ width: `${100 / columns}%` }}>
                <GridCell index={i} columns={columns}>
                  <SkeletonCard />
                </GridCell>
              </View>
            ))}
          </View>
        </ShimmerGroup>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <PhotoStatusBar overPhoto={overPhoto} />
      <AnimatedFlashList
        ref={listRef}
        data={showSkeleton ? [] : stations}
        key={columns}
        keyExtractor={keyExtractor}
        numColumns={columns}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={showSkeleton ? null : <EmptyState />}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        // FlashList v2 anchors the first visible item by default, which made the
        // list jump mid-way when a filter put items back in front of it.
        maintainVisibleContentPosition={{ disabled: true }}
        contentContainerStyle={{ paddingBottom: LIST_BOTTOM_PADDING }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            // The pull only triggers the refresh. The "Updating" pill in the header is the
            // single loading state, so the native spinner is released straight away.
            refreshing={false}
            onRefresh={refreshStations}
            tintColor="transparent"
            colors={["transparent"]}
            progressBackgroundColor="transparent"
            progressViewOffset={insets.top + COMPACT_BAR_HEIGHT}
          />
        }
      />

      <CompactHeader
        title={title}
        scrollY={scrollY}
        handoff={handoff}
        hideY={hideY}
        right={
          <>
            <StationFilterButton
              variant={overPhoto ? "glass" : "surface"}
              stations={sourceStations}
              value={filters}
              onChange={changeFilters}
            />
            <HeaderActions variant={overPhoto ? "glass" : "surface"} />
          </>
        }
      />
    </View>
  );
}

/**
 * The filters that are on, as filled chips under the title; tapping one
 * clears it. The filter button in the bar is where they are chosen.
 */
function ActiveFilters({ value, onChange }: { value: StationFilters; onChange: (next: StationFilters) => void }) {
  const { t } = useT();
  const chips = [
    value.genre && { key: "genre" as const, label: genreName(value.genre) },
    value.country && { key: "country" as const, label: countryName(value.country) },
    value.language && { key: "language" as const, label: languageName(value.language) },
  ].filter((c) => !!c);
  if (chips.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 24 }}
    >
      {chips.map((c) => (
        <Chip
          key={c.key}
          label={c.label}
          selected
          removable
          accessibilityLabel={t("filters.remove", { label: c.label })}
          onPress={() => onChange({ ...value, [c.key]: null })}
        />
      ))}
    </ScrollView>
  );
}
