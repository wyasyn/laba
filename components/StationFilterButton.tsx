import { PressableScale } from "@/components/ui/PressableScale";
import { Sheet } from "@/components/ui/Sheet";
import { Chip } from "@/components/ui/Chip";
import { GlassView } from "@/components/ui/GlassView";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/motion";
import type { Station } from "@/lib/schemas";
import {
  activeFilterCount,
  countryName,
  genreName,
  languageName,
  matchesFilters,
  NO_FILTERS,
  topCategories,
  topCountries,
  topLanguages,
  type StationFilters,
} from "@/lib/search";
import { useTheme } from "@/lib/useTheme";
import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

export { NO_FILTERS };

/** "News, Uganda, Luganda": the filters that are set, for labels and summaries. */
export function filterSummary(value: StationFilters) {
  return [
    value.genre && genreName(value.genre),
    value.country && countryName(value.country),
    value.language && languageName(value.language),
  ]
    .filter(Boolean)
    .join(", ");
}

interface StationFilterButtonProps {
  /** Matches IconButton: surface on themed backgrounds, glass over a photo. */
  variant?: "surface" | "glass";
  /** Stations the options are drawn from. */
  stations: Station[];
  value: StationFilters;
  onChange: (next: StationFilters) => void;
}

/**
 * Round header button, sized like the search button beside it, that opens the
 * filter sheet. Filled while any filter is on, with a badge for how many.
 */
export function StationFilterButton({ variant = "surface", stations, value, onChange }: StationFilterButtonProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const { t } = useT();

  const activeCount = activeFilterCount(value);
  const active = activeCount > 0;

  return (
    <>
      <PressableScale
        onPress={() => setOpen(true)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={active ? t("filters.active", { summary: filterSummary(value) }) : t("filters.open")}
        scaleTo={0.9}
      >
        {active ? (
          <View className="items-center justify-center rounded-full bg-primary" style={SIZE}>
            <HugeiconsIcon icon={FilterHorizontalIcon} size={18} color={colors.onPrimary} />
          </View>
        ) : variant === "glass" ? (
          <GlassView dark style={SIZE} className="items-center justify-center">
            <HugeiconsIcon icon={FilterHorizontalIcon} size={18} color="#FFFFFF" />
          </GlassView>
        ) : (
          <View className="items-center justify-center rounded-full border border-border bg-surface" style={SIZE}>
            <HugeiconsIcon icon={FilterHorizontalIcon} size={18} color={colors.textPrimary} />
          </View>
        )}
        {active ? (
          <View
            className="absolute items-center justify-center rounded-full bg-background"
            style={{ top: -3, right: -3, width: 18, height: 18, borderWidth: 1.5, borderColor: colors.primary }}
          >
            <Text className="text-[10px] font-bold">{activeCount}</Text>
          </View>
        ) : null}
      </PressableScale>

      <FilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
        stations={stations}
        value={value}
        onChange={onChange}
      />
    </>
  );
}

/** Same size as IconButton, so it pairs with the search button. */
const SIZE = { width: 40, height: 40, borderRadius: 20 };

interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The footer button, labelled with how many stations match. */
  onConfirm: () => void;
  /** Stations the options and the count are drawn from. */
  stations: Station[];
  value: StationFilters;
  onChange: (next: StationFilters) => void;
}

/**
 * The one filter sheet in the app: genre first, then country and language.
 * Home, the TV and Radio lists and Search all open this, so they match.
 */
export function FilterSheet({ visible, onClose, onConfirm, stations, value, onChange }: FilterSheetProps) {
  const { colors } = useTheme();
  const { t, plural } = useT();

  const genres = useMemo(() => topCategories(stations, 24), [stations]);
  const countries = useMemo(() => topCountries(stations, 24), [stations]);
  const languages = useMemo(() => topLanguages(stations, 24), [stations]);
  const resultCount = useMemo(() => stations.filter((s) => matchesFilters(s, value)).length, [stations, value]);
  const active = activeFilterCount(value) > 0;

  // Genre first: it's what people browse by. A group with fewer than two
  // options has nothing to choose, so it's left out.
  const groups = (
    [
      { key: "genre", title: t("filters.genre"), anyLabel: t("filters.all"), options: genres, labelOf: genreName },
      { key: "country", title: t("filters.country"), anyLabel: t("filters.any"), options: countries, labelOf: countryName },
      { key: "language", title: t("filters.language"), anyLabel: t("filters.any"), options: languages, labelOf: languageName },
    ] satisfies { key: keyof StationFilters; title: string; anyLabel: string; options: string[]; labelOf: (v: string) => string }[]
  ).filter((g) => g.options.length >= 2);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel={t("filters.close")}
      title={t("filters.title")}
      subtitle={t("filters.subtitle")}
      headerAction={
        active ? (
          <Pressable
            onPress={() => {
              // Chips give their own haptic; the reset button adds one here.
              haptic.select();
              onChange(NO_FILTERS);
            }}
            hitSlop={12}
            accessibilityRole="button"
            className="h-9 justify-center rounded-full bg-primary/10 px-3.5 active:opacity-60"
          >
            <Text className="text-[13px] font-semibold text-text-secondary">{t("filters.reset")}</Text>
          </Pressable>
        ) : null
      }
      footer={
        <PressableScale
          onPress={onConfirm}
          accessibilityRole="button"
          className="h-14 items-center justify-center rounded-full bg-primary"
        >
          <Text className="text-[16px] font-semibold" style={{ color: colors.onPrimary }}>
            {plural("filters.show", resultCount)}
          </Text>
        </PressableScale>
      }
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 4 }}>
        {groups.map((group, i) => (
          <View key={group.key}>
            {i > 0 ? <View className="my-6 h-px bg-border" /> : null}
            <Group
              title={group.title}
              anyLabel={group.anyLabel}
              options={group.options}
              labelOf={group.labelOf}
              selected={value[group.key]}
              onSelect={(next) => onChange({ ...value, [group.key]: next })}
            />
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}

/** Options shown before "Show all", so a long list doesn't crowd the sheet. */
const COLLAPSED = 7;

function Group({
  title,
  anyLabel,
  options,
  labelOf,
  selected,
  onSelect,
}: {
  title: string;
  anyLabel: string;
  options: string[];
  labelOf: (value: string) => string;
  selected: string | null;
  onSelect: (value: string | null) => void;
}) {
  const { t } = useT();
  const [expanded, setExpanded] = useState(false);

  // Keep the current choice visible even when the list is collapsed.
  const pinned = selected !== null && options.indexOf(selected) >= COLLAPSED;
  const visible = expanded ? options : options.slice(0, COLLAPSED);
  const items: { value: string | null; label: string }[] = [
    { value: null, label: anyLabel },
    ...(pinned && !expanded ? [selected] : []).map((o) => ({ value: o, label: labelOf(o) })),
    ...visible.map((o) => ({ value: o, label: labelOf(o) })),
  ];
  const hidden = options.length - COLLAPSED;

  return (
    <View>
      <View className="mb-4 flex-row items-baseline justify-between">
        <Text className="text-[17px] font-semibold tracking-tight">{title}</Text>
        <Text className="text-[14px] text-text-secondary">{selected === null ? anyLabel : labelOf(selected)}</Text>
      </View>
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {items.map(({ value, label }) => (
          <Chip key={value ?? ""} label={label} selected={selected === value} onPress={() => onSelect(value)} />
        ))}
      </View>
      {hidden > 0 ? (
        <Pressable
          onPress={() => {
            haptic.select();
            setExpanded((e) => !e);
          }}
          hitSlop={8}
          accessibilityRole="button"
          className="mt-4 self-start py-1 active:opacity-60"
        >
          <Text className="text-[14px] font-semibold underline">
            {expanded ? t("filters.less") : t("filters.more", { count: options.length })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
