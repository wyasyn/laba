import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { duration, easing, spring } from "@/lib/motion";
import { useTheme } from "@/lib/useTheme";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** Shown on the right of the title row, e.g. a Reset link. */
  headerAction?: ReactNode;
  /** Pinned under the content, e.g. a primary button. */
  footer?: ReactNode;
  /** Accessibility label for the close button and the backdrop. */
  closeLabel: string;
  children: ReactNode;
}

/**
 * Bottom sheet shared by every picker in the app. The backdrop fades while
 * the sheet springs up from below, and both animate out before the modal
 * unmounts, so opening and closing feel like one continuous motion.
 */
export function Sheet({ visible, onClose, title, subtitle, headerAction, footer, closeLabel, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const offset = useSharedValue(height);

  // Mount as soon as it opens (during render, not in an effect); unmount only
  // once the closing animation has finished.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      progress.set(withTiming(1, { duration: duration.base, easing: easing.out }));
      offset.set(withSpring(0, spring.gentle));
    } else if (mounted) {
      progress.set(withTiming(0, { duration: duration.fast }));
      offset.set(
        withTiming(height, { duration: duration.base, easing: easing.standard }, (done) => {
          if (done) scheduleOnRN(setMounted, false);
        }),
      );
    }
    // Only the visibility drives the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end">
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <Pressable className="flex-1 bg-black/50" onPress={onClose} accessibilityLabel={closeLabel} />
        </Animated.View>

        <Animated.View
          style={[sheetStyle, { maxHeight: height * 0.88, paddingBottom: insets.bottom + 20, borderCurve: "continuous" }]}
          className="rounded-t-[32px] bg-surface-elevated"
        >
          <View className="items-center pb-2 pt-3">
            <View className="h-[5px] w-10 rounded-full bg-text-tertiary/40" />
          </View>

          {title ? (
            <View className="flex-row items-start justify-between gap-4 px-6 pb-2 pt-3">
              <View className="flex-1">
                <Text className="text-[22px] font-bold tracking-tight">{title}</Text>
                {subtitle ? (
                  <Text className="mt-1.5 text-[14px] leading-5 text-text-secondary">{subtitle}</Text>
                ) : null}
              </View>
              <View className="flex-row items-center gap-2">
                {headerAction}
                <PressableScale
                  onPress={onClose}
                  hitSlop={8}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={closeLabel}
                  className="h-9 w-9 items-center justify-center rounded-full bg-primary/10"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={18} color={colors.textSecondary} />
                </PressableScale>
              </View>
            </View>
          ) : null}

          <View style={{ flexShrink: 1 }}>{children}</View>

          {footer ? <View className="px-6 pt-4">{footer}</View> : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

/** One choice in a sheet list: roomy row with a check when selected. */
export function SheetOption({
  label,
  description,
  selected,
  onPress,
  check,
}: {
  label: string;
  description?: string;
  selected?: boolean;
  onPress: () => void;
  check: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={
        selected
          ? "min-h-[60px] flex-row items-center justify-between rounded-full bg-primary/10 px-6 py-4"
          : "min-h-[60px] flex-row items-center justify-between rounded-full px-6 py-4 active:bg-primary/5"
      }
      style={{ borderCurve: "continuous" }}
    >
      <View className="flex-1 pr-3">
        <Text className={selected ? "text-[16px] font-semibold" : "text-[16px] font-medium"}>{label}</Text>
        {description ? <Text className="mt-0.5 text-[13px] text-text-secondary">{description}</Text> : null}
      </View>
      {selected ? check : null}
    </Pressable>
  );
}
