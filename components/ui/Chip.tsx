import { haptic } from "@/lib/motion";
import { useTheme } from "@/lib/useTheme";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { cn } from "@/lib/utils";
import { memo } from "react";
import { Pressable, View, type AccessibilityRole, type LayoutChangeEvent } from "react-native";
import { Text } from "./Text";

/** Height of every chip in the app. */
export const CHIP_HEIGHT = 36;

interface ChipProps {
  label: string;
  onPress: () => void;
  /** Filled while selected. */
  selected?: boolean;
  /** Small number after the label, e.g. how many results it leads to. */
  count?: number;
  /** Shows a small cross after the label: pressing the chip removes it. */
  removable?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
}

/**
 * The one chip used across the app: category rails, genre shortcuts and the
 * filter sheet all render this, so they look and behave the same. Bordered
 * pill on the surface colour; selected is filled with the primary colour.
 * Plain views (no per-chip animation) keep a rail cheap to mount.
 */
export const Chip = memo(function Chip({
  label,
  onPress,
  selected = false,
  count,
  removable = false,
  onLayout,
  accessibilityRole = "button",
  accessibilityLabel,
}: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onLayout={onLayout}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? (count != null ? `${label}, ${count}` : label)}
    >
      {({ pressed }) => (
        <View
          style={{ height: CHIP_HEIGHT, opacity: pressed ? 0.7 : 1 }}
          className={cn(
            "flex-row items-center gap-1.5 rounded-full border px-4",
            selected ? "border-primary bg-primary" : "border-border bg-surface",
          )}
        >
          <Text
            className={cn(
              "text-[13px] font-semibold capitalize",
              selected ? "text-primary-foreground" : "text-text-secondary",
            )}
          >
            {label}
          </Text>
          {count != null ? (
            <Text
              className={cn(
                "text-[11px] font-semibold",
                selected ? "text-primary-foreground opacity-80" : "text-text-tertiary",
              )}
            >
              {count}
            </Text>
          ) : null}
          {removable ? (
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={14}
              strokeWidth={2.2}
              color={selected ? colors.onPrimary : colors.textSecondary}
            />
          ) : null}
        </View>
      )}
    </Pressable>
  );
});
