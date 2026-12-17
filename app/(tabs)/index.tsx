import { BackupInvite } from "@/components/BackupInvite";
import { CategoryRow } from "@/components/CategoryRow";
import { HeaderActions } from "@/components/HeaderActions";
import { HomeBackdrop, useHomeBackdropHeight } from "@/components/HomeBackdrop";
import { HomeGenreChips, HomeSearchField } from "@/components/HomeSearchField";
import { RefreshIndicator } from "@/components/RefreshIndicator";
import { SkeletonCard, SkeletonTitle } from "@/components/SkeletonCard";
import { LIST_BOTTOM_PADDING } from "@/components/StationList";
import { COMPACT_BAR_HEIGHT, CompactHeader, useCollapsingHeader } from "@/components/ui/CollapsingHeader";
import { ShimmerGroup } from "@/components/ui/Shimmer";
import { Text } from "@/components/ui/Text";
import { useT, type MessageKey } from "@/lib/i18n";
import { duration } from "@/lib/motion";
import { mixInternational, rankFeatured } from "@/lib/homeSections";
import { topCategories } from "@/lib/search";
import { personalRows } from "@/lib/taste";
import { useTheme } from "@/lib/useTheme";
import { useHideTabBarOnScroll } from "@/stores/useChromeStore";
import { useFavouritesStore } from "@/stores/useFavouritesStore";
import { useStationStore } from "@/stores/useStationStore";
import { useTasteStore } from "@/stores/useTasteStore";
import { useFocusEffect, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
import { RefreshControl, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedReaction } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useShallow } from "zustand/react/shallow";

/** Home rows show a taste of each list; the full list is one tap away. */
const ROW_LIMIT = 12;

/** Rows learned from what this person plays. All empty for a new user. */
function usePersonalRows(now: number) {
  const stations = useStationStore((s) => s.stations);
  const profile = useTasteStore((s) => s.profile);
  const favourites = useFavouritesStore((s) => s.ids);
  return useMemo(
    () => personalRows(stations, profile, favourites, now, ROW_LIMIT),
    [stations, profile, favourites, now],
  );
}

function sameHour(a: number, b: number) {
  return Math.abs(a - b) < 3_600_000 && new Date(a).getHours() === new Date(b).getHours();
}

/**
 * Light status bar while Home is open over the photo. Kept in its own component
 * so focus changes re-render only this, not the whole screen.
 */
function HomeStatusBar({ overPhoto }: { overPhoto: boolean }) {
  const isFocused = useIsFocused();
  return isFocused && overPhoto ? <StatusBar style="light" /> : null;
}

function greetingKey(now: number): MessageKey {
  const hour = new Date(now).getHours();
  if (hour < 12) return "home.greetingMorning";
  if (hour < 17) return "home.greetingAfternoon";
  return "home.greetingEvening";
}

/** Text shadow that keeps white copy readable over any part of the photo. */
const ON_PHOTO = {
  textShadowColor: "rgba(0,0,0,0.45)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 8,
} as const;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const backdropHeight = useHomeBackdropHeight();
  const { height: windowHeight } = useWindowDimensions();
  const light = useTheme().resolved === "light";

  const {
    stations,
    isLoading,
    refreshStations,
    internationalStations,
    featuredStations,
  } = useStationStore(
    useShallow((s) => ({
      stations: s.stations,
      isLoading: s.isLoading,
      refreshStations: s.refreshStations,
      internationalStations: s.internationalStations,
      featuredStations: s.featuredStations,
    })),
  );

  const featuredRow = useMemo(() => rankFeatured(featuredStations, ROW_LIMIT), [featuredStations]);
  const worldStations = useMemo(() => mixInternational(internationalStations, ROW_LIMIT), [internationalStations]);
  const genres = useMemo(() => topCategories(stations, 8), [stations]);

  // The tab stays mounted, so the clock is re-read on every visit to keep the
  // greeting and the time-of-day order fresh. Within the same hour the old value
  // is kept, so a plain tab switch doesn't rebuild every row.
  const [now, setNow] = useState(Date.now);
  useFocusEffect(useCallback(() => setNow((prev) => (sameHour(prev, Date.now()) ? prev : Date.now())), []));
  const personal = usePersonalRows(now);

  const showSkeleton = isLoading && stations.length === 0;

  // The greeting starts about a third of the way down, over the photo.
  const barBottom = insets.top + COMPACT_BAR_HEIGHT;
  const introSpacer = Math.max(Math.round(windowHeight * 0.3) - barBottom, 24);

  // Where the search field sits in the page. The frosted bar fades in as the
  // field slides under it, and the bar's own search button takes over then.
  const [field, setField] = useState({ y: barBottom + introSpacer + 80, height: 56 });
  const handoff: [number, number] = [
    Math.max(field.y - barBottom - 60, 0),
    Math.max(field.y + field.height - barBottom, 1),
  ];

  // Once past the field, scrolling down slides the bar and the tab bar away;
  // scrolling up brings them back.
  const { scrollY, hideY, onScroll } = useCollapsingHeader({
    hideDistance: COMPACT_BAR_HEIGHT,
    hideAfter: handoff[1],
  });
  useHideTabBarOnScroll(hideY, COMPACT_BAR_HEIGHT);

  const [pastField, setPastField] = useState(false);
  useAnimatedReaction(
    () => scrollY.get() >= handoff[1],
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setPastField, next);
    },
    [handoff[1]],
  );

  // While the page top is the photo, the status bar uses light content. In
  // light mode the photo fades to white, so that ends partway down it.
  const [overPhoto, setOverPhoto] = useState(true);
  const threshold = light ? backdropHeight * 0.5 : handoff[1];
  useAnimatedReaction(
    () => scrollY.get() < threshold,
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setOverPhoto, next);
    },
    [threshold],
  );

  return (
    <View className="flex-1 bg-background">
      <HomeStatusBar overPhoto={overPhoto} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: LIST_BOTTOM_PADDING }}
        refreshControl={
          <RefreshControl
            // The pull only triggers the refresh. The "Updating" pill in the header is the
            // single loading state, so the native spinner is released straight away.
            refreshing={false}
            onRefresh={refreshStations}
            tintColor="transparent"
            colors={["transparent"]}
            progressBackgroundColor="transparent"
            progressViewOffset={insets.top + 48}
          />
        }
      >
        <HomeBackdrop scrollY={scrollY} />
        {/* Keeps the greeting about a third of the way down, over the photo. */}
        <View style={{ height: barBottom + introSpacer }} />
        <View className="mb-5 px-6">
          <Text className="text-[15px] font-medium text-white/85" style={ON_PHOTO}>
            {t(greetingKey(now))}
          </Text>
          <Text
            className="mt-1 text-[30px] font-bold leading-[36px] tracking-tight text-white"
            style={ON_PHOTO}
          >
            {t("home.headline")}
          </Text>
        </View>
        <HomeSearchField
          onLayout={(e) => {
            const { y, height } = e.nativeEvent.layout;
            setField((f) => (f.y === y && f.height === height ? f : { y, height }));
          }}
        />
        <View className="mt-4" style={{ minHeight: 42 }}>
          <HomeGenreChips genres={genres} />
        </View>
        {showSkeleton ? (
          <ShimmerGroup>
            <View className="mt-10 gap-3">
              <SkeletonTitle />
              <View className="flex-row gap-3.5 px-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <View key={i} style={{ width: 148 }}>
                    <SkeletonCard />
                  </View>
                ))}
              </View>
            </View>
          </ShimmerGroup>
        ) : (
          <Animated.View
            key="browse"
            className="mt-10"
            entering={FadeIn.duration(duration.base)}
            exiting={FadeOut.duration(duration.fast)}
          >
            <CategoryRow index={0} title={t("home.jumpBackIn")} headerVariant="inline" stations={personal.jumpBackIn} />
            <BackupInvite hasHistory={personal.jumpBackIn.length > 0} />
            <CategoryRow index={1} title={t("home.forYou")} headerVariant="inline" stations={personal.forYou} />
            {personal.topCategory ? (
              <CategoryRow
                index={2}
                title={t("home.becauseYouLike", {
                  category: personal.topCategory.name.charAt(0).toUpperCase() + personal.topCategory.name.slice(1),
                })}
                headerVariant="inline"
                stations={personal.topCategory.stations}
              />
            ) : null}
            <CategoryRow index={3} title={t("home.featured")} headerVariant="inline" stations={featuredRow} />
            <CategoryRow index={4} title={t("home.world")} headerVariant="inline" stations={worldStations} />
          </Animated.View>
        )}
      </Animated.ScrollView>
      <CompactHeader
        title={t("home.title")}
        scrollY={scrollY}
        handoff={handoff}
        hideY={hideY}
        right={
          <>
            <RefreshIndicator />
            {pastField ? (
              <Animated.View entering={FadeIn.duration(duration.fast)} exiting={FadeOut.duration(duration.fast)}>
                <HeaderActions />
              </Animated.View>
            ) : null}
          </>
        }
      />
    </View>
  );
}
