import { PressableScale } from "@/components/ui/PressableScale";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { enterFromBelow } from "@/lib/motion";
import type { Station } from "@/lib/schemas";
import { useTheme } from "@/lib/useTheme";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { FlashList } from "@shopify/flash-list";
import type { Href } from "expo-router";
import { useRouter } from "expo-router";
import { memo, type ReactNode } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { CARD_META_HEIGHT, CARD_RADIUS, StationCard } from "./StationCard";
import { StationWideCard, WIDE_CARD_HEIGHT, WIDE_CARD_WIDTH } from "./StationWideCard";

interface CategoryRowProps {
  title: string;
  subtitle?: string;
  stations: Station[];
  seeAllHref?: Href;
  /** Size of the full list. When larger than `stations`, a See all tile ends the row. */
  totalCount?: number;
  headerVariant?: "pill" | "inline";
  /** Replaces the See all chip on the right of the header. */
  headerAction?: ReactNode;
  /** Position on the page, used to stagger the entrance. */
  index?: number;
  /** `wide`: two rows of landscape cards, for short personal rows like Jump back in. */
  layout?: "square" | "wide";
}

const CARD_WIDTH = 148;
const ROW_HEIGHT = CARD_WIDTH + CARD_META_HEIGHT + 16;
const WIDE_GAP = 10;
const WIDE_ROW_HEIGHT = WIDE_CARD_HEIGHT * 2 + WIDE_GAP + 16;
const CONTENT_CONTAINER_STYLE = { paddingHorizontal: 24, paddingTop: 16 } as const;

function Gap() {
  return <View style={{ width: 14 }} />;
}

function keyExtractor(item: Station) {
  return item.id;
}

/** Stations in columns of two, filled top to bottom. */
function pairs(stations: Station[]) {
  const out: Station[][] = [];
  for (let i = 0; i < stations.length; i += 2) out.push(stations.slice(i, i + 2));
  return out;
}

function pairKey(item: Station[]) {
  return item[0].id;
}

function renderPair({ item }: { item: Station[] }) {
  return (
    <View style={{ width: WIDE_CARD_WIDTH, gap: WIDE_GAP }}>
      {item.map((station) => (
        <StationWideCard key={station.id} station={station} />
      ))}
    </View>
  );
}

function renderItem({ item }: { item: Station }) {
  return (
    <View style={{ width: CARD_WIDTH }}>
      <StationCard station={item} />
    </View>
  );
}

export const CategoryRow = memo(function CategoryRow({
  title,
  subtitle,
  stations,
  seeAllHref,
  totalCount,
  headerVariant,
  headerAction,
  index = 0,
  layout = "square",
}: CategoryRowProps) {
  const router = useRouter();

  if (stations.length === 0) return null;

  if (layout === "wide") {
    // One column reads better than a half-empty pair of rows.
    const columns = stations.length <= 2 ? stations.map((s) => [s]) : pairs(stations);
    const rows = Math.max(...columns.map((c) => c.length));
    return (
      <Animated.View entering={enterFromBelow(index)} className="mb-10">
        <SectionHeader title={title} subtitle={subtitle} variant={headerVariant} action={headerAction} />
        <View style={{ height: rows === 1 ? WIDE_CARD_HEIGHT + 16 : WIDE_ROW_HEIGHT }}>
          <FlashList
            data={columns}
            keyExtractor={pairKey}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={CONTENT_CONTAINER_STYLE}
            ItemSeparatorComponent={Gap}
            renderItem={renderPair}
          />
        </View>
      </Animated.View>
    );
  }

  const onSeeAll = seeAllHref != null ? () => router.push(seeAllHref) : undefined;
  const remaining = (totalCount ?? 0) - stations.length;

  return (
    <Animated.View entering={enterFromBelow(index)} className="mb-10">
      <SectionHeader
        title={title}
        subtitle={subtitle}
        onSeeAll={onSeeAll}
        variant={headerVariant}
        action={headerAction}
      />
      <View style={{ height: ROW_HEIGHT }}>
        <FlashList
        data={stations}
        keyExtractor={keyExtractor}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={CONTENT_CONTAINER_STYLE}
        ItemSeparatorComponent={Gap}
        renderItem={renderItem}
        ListFooterComponent={
          onSeeAll && remaining > 0 ? (
            <SeeAllTile title={title} remaining={remaining} onPress={onSeeAll} />
          ) : null
        }
        />
      </View>
    </Animated.View>
  );
});

function SeeAllTile({ title, remaining, onPress }: { title: string; remaining: number; onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useT();
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.965}
      accessibilityRole="button"
      accessibilityLabel={t("section.seeAllMoreLabel", { title, count: remaining })}
      containerStyle={{ width: CARD_WIDTH, marginLeft: 14 }}
    >
      <View
        className="items-center justify-center gap-3 border border-border bg-surface"
        style={{ width: CARD_WIDTH, height: CARD_WIDTH, borderRadius: CARD_RADIUS, borderCurve: "continuous" }}
      >
        <View className="h-12 w-12 items-center justify-center rounded-full bg-surface-light">
          <HugeiconsIcon icon={ArrowRight01Icon} size={22} color={colors.textPrimary} strokeWidth={2.2} />
        </View>
        <View className="items-center">
          <Text className="text-[15px] font-semibold">{t("section.seeAll")}</Text>
          <Text className="mt-0.5 text-[12px] font-medium text-text-secondary">{t("section.more", { count: remaining })}</Text>
        </View>
      </View>
    </PressableScale>
  );
}
