import { CompactHeader, COMPACT_BAR_HEIGHT, LargeTitle, useCollapsingHeader } from "@/components/ui/CollapsingHeader";
import { FilterChips, FILTER_CHIPS_HEIGHT } from "@/components/ui/FilterChips";
import { GlassView } from "@/components/ui/GlassView";
import { ShimmerGroup } from "@/components/ui/Shimmer";
import { HomeBackdrop, useHomeBackdropHeight } from "@/components/HomeBackdrop";
import { useTheme } from "@/lib/useTheme";
import type { Station, StationType } from "@/lib/schemas";
import { hasCategory, matchesFilters, topCategories, type StationFilters } from "@/lib/search";
import { useHideTabBarOnScroll } from "@/stores/useChromeStore";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ImageSource } from "expo-image";
import { useStationStore } from "@/stores/useStationStore";
import { FlashList, type FlashListRef, type ListRenderItemInfo } from "@shopify/flash-list";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { RefreshControl, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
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
  /** Photo behind the title and the category rail. */
  backdrop: ImageSource | number;
}

/** Light status bar while the list is open over its photo; only when focused. */
function PhotoStatusBar({ overPhoto }: { overPhoto: boolean }) {
  const isFocused = useIsFocused();
  return isFocused && overPhoto ? <StatusBar style="light" /> : null;
}

/** Bottom padding so the last row clears the tab bar and the mini-player. */
export const LIST_BOTTOM_PADDING = 180;

/** Space under the category chips, in the page and when pinned under the bar. */
const RAIL_GAP = 12;
/** Height of the pinned rail: the chips plus their gap. */
const RAIL_HEIGHT = FILTER_CHIPS_HEIGHT + RAIL_GAP;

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

  const [category, setCategory] = useState<string | null>(null);
  const [filters, setFilters] = useState<StationFilters>(NO_FILTERS);

  // Where the rail sits in the scroll content. Once it scrolls up to the bar,
  // a pinned copy takes over just under the bar; a new choice brings the top
  // of its results into view under it.
  const tabsY = useRef(0);
  const tabsYValue = useSharedValue(0);
  const barBottom = insets.top + COMPACT_BAR_HEIGHT;

  const categories = useMemo(() => topCategories(sourceStations), [sourceStations]);

  const stations = useMemo(
    () =>
      sourceStations.filter(
        (s) => (category === null || hasCategory(s, category)) && matchesFilters(s, filters),
      ),
    [sourceStations, category, filters],
  );

  const showSkeleton = isLoading && sourceStations.length === 0;

  // The title sits lower than usual so the top of the photo shows above it,
  // and it hands off to the compact bar once it reaches the bar.
  const introSpacer = Math.round(windowHeight * 0.14);
  const handoff: [number, number] = [introSpacer + 24, introSpacer + 64];

  // Scrolling down slides the bar, the pinned chips and the tab bar away so
  // the grid gets the whole screen; scrolling up brings them back.
  const hideDistance = COMPACT_BAR_HEIGHT + RAIL_HEIGHT;
  const { scrollY, hideY, onScroll } = useCollapsingHeader({ hideDistance, hideAfter: handoff[1] });
  useHideTabBarOnScroll(hideY, hideDistance);

  // The pinned copy mounts only while the page's own rail is under the bar.
  // Until the rail has been measured, the page's copy is the one on screen.
  const [pinned, setPinned] = useState(false);
  useAnimatedReaction(
    () => {
      const y = tabsYValue.get();
      return y > 0 && y - scrollY.get() <= barBottom - hideY.get();
    },
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setPinned, next);
    },
    [barBottom],
  );

  const pinnedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(tabsYValue.get() - scrollY.get(), barBottom - hideY.get()) }],
  }));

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

  const scrollToResults = () => {
    // If the list was scrolled past the rail, bring the rail back to just
    // under the bar so the new results start in view.
    const offset = tabsY.current - barBottom;
    hideY.set(0);
    if (scrollY.get() > offset) {
      listRef.current?.scrollToOffset({ offset, animated: false });
    }
  };

  const selectCategory = (next: string | null) => {
    setCategory(next);
    scrollToResults();
  };

  const changeFilters = (next: StationFilters) => {
    setFilters(next);
    scrollToResults();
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
      {/* Rendered in place with the header, so it shows as soon as the title does. */}
      <View
        onLayout={(e) => {
          tabsY.current = e.nativeEvent.layout.y;
          tabsYValue.set(e.nativeEvent.layout.y);
        }}
        style={{ paddingBottom: RAIL_GAP + 8 }}
      >
        <FilterChips options={categories} selected={category} onSelect={selectCategory} />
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

      {pinned ? (
        // Shares the bar's frosted glass, so the bar and the chips read as one header.
        <Animated.View pointerEvents="box-none" style={[styles.pinned, pinnedStyle]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <GlassView style={StyleSheet.absoluteFill} intensity={60} />
            <View className="absolute bottom-0 left-0 right-0 h-px bg-border" />
          </View>
          <FilterChips options={categories} selected={category} onSelect={selectCategory} />
        </Animated.View>
      ) : null}

      <CompactHeader
        title={title}
        scrollY={scrollY}
        handoff={handoff}
        hideY={hideY}
        divider={!pinned}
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

const styles = StyleSheet.create({
  pinned: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: RAIL_HEIGHT,
  },
});
