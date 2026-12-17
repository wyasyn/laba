import { useT } from "@/lib/i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import { Chip, CHIP_HEIGHT } from "./Chip";

interface FilterChipsProps {
  options: string[];
  /** null means "All". */
  selected: string | null;
  onSelect: (value: string | null) => void;
  allLabel?: string;
  /** Optional count shown after each label, keyed by option ("" for All). */
  counts?: Record<string, number>;
  /** Display labels keyed by option; options are shown as-is otherwise. */
  labels?: Record<string, string>;
  /** Rendered after the rail, e.g. a button for more filters. */
  trailing?: ReactNode;
}

export const FILTER_CHIPS_HEIGHT = 44;
export { CHIP_HEIGHT };
const GUTTER = 24;

type Frame = { x: number; width: number };

/**
 * A row of Chips that scrolls sideways (never wraps), with "All" first. The
 * selected chip is scrolled towards the middle so the next options show.
 */
export function FilterChips({
  options,
  selected,
  onSelect,
  allLabel,
  counts,
  labels,
  trailing,
}: FilterChipsProps) {
  const { t } = useT();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const frames = useRef<Record<string, Frame>>({});
  const [viewport, setViewport] = useState(0);

  const key = selected ?? "";

  const centre = (target: string, animate: boolean) => {
    const frame = frames.current[target];
    if (!frame || viewport === 0) return;
    const centred = frame.x - (viewport - frame.width) / 2;
    scrollRef.current?.scrollTo({ x: Math.max(0, centred), animated: animate });
  };

  useEffect(() => {
    centre(key, true);
    // centre reads refs only; re-run when the selection or viewport changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, viewport]);

  if (options.length === 0 && !trailing) return null;

  const onChipLayout = (value: string) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    frames.current[value] = { x, width };
    if (value === key) centre(value, false);
  };

  const items: { value: string | null; label: string }[] = [
    { value: null, label: allLabel ?? t("filters.all") },
    ...options.map((o) => ({ value: o, label: labels?.[o] ?? o })),
  ];

  const rail = (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: trailing ? 1 : 0, flexShrink: 1, height: FILTER_CHIPS_HEIGHT }}
      contentContainerStyle={{
        alignItems: "center",
        gap: 10,
        paddingHorizontal: trailing ? 0 : GUTTER,
      }}
      onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
    >
      {items.map(({ value, label }) => (
        <Chip
          key={value ?? ""}
          label={label}
          count={counts?.[value ?? ""]}
          selected={selected === value}
          accessibilityRole="tab"
          onLayout={onChipLayout(value ?? "")}
          onPress={() => onSelect(value === null || selected === value ? null : value)}
        />
      ))}
    </ScrollView>
  );

  if (!trailing) return rail;
  return (
    <View className="flex-row items-center gap-2.5" style={{ marginHorizontal: GUTTER }}>
      {rail}
      {trailing}
    </View>
  );
}
