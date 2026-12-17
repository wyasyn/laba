import { withAlpha } from "@/constants/theme";
import { useTheme } from "@/lib/useTheme";
import { Image, type ImageSource } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";

const BACKDROP = require("@/assets/images/home/backdrop.jpg");

/** The photo drifts at this fraction of the page scroll, for depth. */
const SCROLL_PARALLAX = 0.35;

/** Height of the photo behind the top of Home: most of the first screen. */
export function useHomeBackdropHeight() {
  const { height } = useWindowDimensions();
  return Math.round(Math.min(Math.max(height * 0.8, 520), 860));
}

/**
 * Full-bleed photo behind the top of Home. Clear at the top, it darkens a
 * little behind the greeting and search, then melts into the page background
 * so the rows below sit on a plain surface. Place it first in the scroll
 * content; it is absolutely positioned and does not take up space.
 */
export function HomeBackdrop({
  scrollY,
  source = BACKDROP,
  height: heightOverride,
  contentPosition = "top",
  transition = 250,
}: {
  scrollY: SharedValue<number>;
  /** The photo. Search passes its own; Home uses the default. */
  source?: ImageSource | number;
  /** Overrides the default height, for a screen that lays out differently. */
  height?: number;
  /** Which part of the photo to keep when it is cropped. */
  contentPosition?: "top" | "center";
  /** Fade-in on load, in ms. */
  transition?: number;
}) {
  const defaultHeight = useHomeBackdropHeight();
  const height = heightOverride ?? defaultHeight;
  const reduceMotion = useReducedMotion();
  const { colors } = useTheme();
  const bg = colors.background;

  // Pulling down, the whole backdrop stretches up from its bottom edge to
  // fill the gap above it.
  const rootStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return { transform: [{ scale: y < 0 ? 1 - y / height : 1 }] };
  });

  // Scrolling down, the photo lags behind the page and fades out.
  const imageStyle = useAnimatedStyle(() => {
    const y = Math.max(scrollY.get(), 0);
    return {
      transform: [{ translateY: reduceMotion ? 0 : y * SCROLL_PARALLAX }],
      opacity: interpolate(y, [height * 0.3, height * 0.9], [1, 0], Extrapolation.CLAMP),
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.root, { height }, rootStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={contentPosition}
          transition={transition}
        />
      </Animated.View>
      {/* Status bar and wordmark legibility. */}
      <LinearGradient colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0)"]} style={styles.topScrim} />
      {/* A soft dark band behind the greeting and search, whatever the theme. */}
      <LinearGradient
        colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.45)", "rgba(0,0,0,0.25)"]}
        locations={[0.15, 0.45, 0.7]}
        style={StyleSheet.absoluteFill}
      />
      {/* Fade into the page. */}
      <LinearGradient
        colors={[withAlpha(bg, 0), withAlpha(bg, 0.6), withAlpha(bg, 0.94), bg]}
        locations={[0.38, 0.58, 0.72, 0.86]}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    transformOrigin: "bottom",
  },
  topScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 160,
  },
});
