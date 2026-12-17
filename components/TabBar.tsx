import { GlassView } from "@/components/ui/GlassView";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n";
import { duration, easing, haptic } from "@/lib/motion";
import { useTheme } from "@/lib/useTheme";
import { useChromeStore } from "@/stores/useChromeStore";
import { router, type Href, type Tabs } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState, type ComponentProps } from "react";
import { Image, StyleSheet, View, type ImageSourcePropType } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** expo-router ships its own copy of the bottom-tabs types, so take them from its Tabs. */
type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** URL of a tab route in the (tabs) group: "index" is the root. */
const tabHref = (name: string) => (name === "index" ? "/" : `/${name}`) as Href;

/** Height of the floating pill itself. */
const PILL_HEIGHT = 64;
/** Gap between the pill and the bottom safe area. */
const PILL_GAP = 8;
/** Space the bar takes above the bottom safe area. */
export const TAB_BAR_HEIGHT = PILL_HEIGHT + PILL_GAP;
/** How far the fade behind the pill reaches above it. */
const FADE_EXTRA = 40;

/** Wait after launch, then between tabs, so preloading never competes with the first screen. */
const PRELOAD_DELAY_MS = 1500;
const PRELOAD_GAP_MS = 400;

/** Outline icon by default, filled when selected. Sources live in assets/images/tabs/svg. */
const TABS: Record<string, { label: MessageKey; icon: ImageSourcePropType; selected: ImageSourcePropType }> = {
  index: {
    label: "tabs.home",
    icon: require("@/assets/images/tabs/home.png"),
    selected: require("@/assets/images/tabs/home-filled.png"),
  },
  tv: {
    label: "tabs.tv",
    icon: require("@/assets/images/tabs/live_tv.png"),
    selected: require("@/assets/images/tabs/live_tv-filled.png"),
  },
  radio: {
    label: "tabs.radio",
    icon: require("@/assets/images/tabs/radio.png"),
    selected: require("@/assets/images/tabs/radio-filled.png"),
  },
  settings: {
    label: "tabs.settings",
    icon: require("@/assets/images/tabs/settings.png"),
    selected: require("@/assets/images/tabs/settings-filled.png"),
  },
};

/**
 * Floating pill tab bar drawn over the screens so it can slide away while a
 * list scrolls down (see useHideTabBarOnScroll) and give that space to the content.
 */
export function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, resolved } = useTheme();
  const { t } = useT();
  const hidden = useChromeStore((s) => s.tabBarHidden);
  // Extra distance so the shadow is off screen too once hidden.
  const height = TAB_BAR_HEIGHT + insets.bottom + 24;

  // Tabs mount on first visit by default, so the first tap on TV or Radio built a
  // whole grid during the switch animation. Build the other tabs in the background
  // once the app is idle, one at a time, so that tap only has to animate.
  const [preloadNames] = useState(() =>
    state.routes.map((r) => r.name).filter((_, i) => i !== state.index),
  );
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let idle: number | undefined;
    timers.push(
      setTimeout(() => {
        idle = requestIdleCallback(
          () => {
            preloadNames.forEach((name, i) => {
              timers.push(setTimeout(() => router.prefetch(tabHref(name)), i * PRELOAD_GAP_MS));
            });
          },
          { timeout: 2000 },
        );
      }, PRELOAD_DELAY_MS),
    );
    return () => {
      timers.forEach(clearTimeout);
      if (idle !== undefined) cancelIdleCallback(idle);
    };
  }, [preloadNames]);

  const progress = useSharedValue(hidden ? 1 : 0);
  useEffect(() => {
    progress.set(withTiming(hidden ? 1 : 0, { duration: duration.base, easing: easing.standard }));
  }, [hidden, progress]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.get() * height }],
  }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));

  return (
    <>
      {/* Fades the content out behind the pill so it doesn't show through under it. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.fade, { height: insets.bottom + TAB_BAR_HEIGHT + FADE_EXTRA }, fadeStyle]}
      >
        <LinearGradient
          colors={[`${colors.background}00`, `${colors.background}CC`, colors.background]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        pointerEvents={hidden ? "none" : "auto"}
        style={[
          styles.bar,
          {
            bottom: insets.bottom + PILL_GAP,
            borderColor: colors.border,
            boxShadow: resolved === "dark"
              ? "0 8px 24px rgba(0,0,0,0.45)"
              : "0 8px 24px rgba(0,0,0,0.12)",
          },
          slideStyle,
        ]}
      >
        <GlassView style={[StyleSheet.absoluteFill, styles.round]} intensity={60} />
        <View className="flex-1 flex-row" style={styles.row}>
          {state.routes.map((route, index) => {
            const tab = TABS[route.name];
            if (!tab) return null;
            const focused = state.index === index;
            const color = focused ? colors.textPrimary : colors.textSecondary;

            // Switch on touch-down, as native tab bars do, so the time the finger
            // rests on the screen isn't added to the switch. The haptic goes with
            // it. A tap on the tab already open still reports on release.
            const emitPress = () =>
              emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });

            const onPressIn = () => {
              haptic.tap();
              if (focused) return;
              if (!emitPress().defaultPrevented) navigateToTab(route.key);
            };

            const onPress = () => {
              if (focused) emitPress();
            };

            const onLongPress = () => emitter.emit({ type: "tabLongPress", target: route.key });

            return (
              <PressableScale
                key={route.key}
                onPressIn={onPressIn}
                onPress={onPress}
                haptics={false}
                onLongPress={onLongPress}
                scaleTo={0.92}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={t(tab.label)}
                containerClassName="flex-1"
                className="flex-1 items-center justify-center gap-1"
              >
                {/* The tint is always rendered and only its opacity changes: toggling the
                    background from transparent lets the view get flattened and recreated,
                    and the recreated view lost its corner radius. */}
                <View
                  collapsable={false}
                  style={[
                    styles.itemTint,
                    { backgroundColor: `${colors.textPrimary}14`, opacity: focused ? 1 : 0 },
                  ]}
                />
                {/* Both icons stay mounted and only their opacity changes. Swapping the
                    source made Android load the other image on the switch, and in a
                    dev build without Metro that load failed and left a blank slot. */}
                <View style={styles.icon}>
                  <Image
                    source={tab.icon}
                    style={[styles.iconLayer, { tintColor: color, opacity: focused ? 0 : 1 }]}
                  />
                  <Image
                    source={tab.selected}
                    style={[styles.iconLayer, { tintColor: color, opacity: focused ? 1 : 0 }]}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  className="text-[11px]"
                  style={{ color, fontWeight: focused ? "700" : "600" }}
                >
                  {t(tab.label)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    position: "absolute",
    left: 16,
    right: 16,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  round: {
    borderRadius: PILL_HEIGHT / 2,
  },
  row: {
    padding: 5,
  },
  itemTint: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: (PILL_HEIGHT - 10) / 2,
  },
  icon: {
    width: 24,
    height: 24,
  },
  iconLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 24,
    height: 24,
  },
});
