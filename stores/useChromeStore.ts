import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { useAnimatedReaction, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { create } from "zustand";

interface ChromeStore {
  /** Tab bar slid away so a list can use the full height. */
  tabBarHidden: boolean;
  setTabBarHidden: (hidden: boolean) => void;
}

export const useChromeStore = create<ChromeStore>((set) => ({
  tabBarHidden: false,
  setTabBarHidden: (tabBarHidden) => set({ tabBarHidden }),
}));

/**
 * Hides the tab bar while the screen's chrome is more than half hidden (see
 * useCollapsingHeader's `hideY`). Leaving the screen shows everything again.
 */
export function useHideTabBarOnScroll(hideY: SharedValue<number>, hideDistance: number) {
  const setTabBarHidden = useChromeStore((s) => s.setTabBarHidden);

  useAnimatedReaction(
    () => hideDistance > 0 && hideY.get() > hideDistance / 2,
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setTabBarHidden, next);
    },
    [hideDistance],
  );

  // The reset runs as the focus effect's cleanup, on blur. useIsFocused would
  // re-render the whole screen on every tab switch, in and out.
  useFocusEffect(
    useCallback(
      () => () => {
        hideY.set(0);
        setTabBarHidden(false);
      },
      [hideY, setTabBarHidden],
    ),
  );
}
