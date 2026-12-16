import * as ScreenOrientation from "expo-screen-orientation";
import { Dimensions } from "react-native";

// Android treats a smallest width of 600dp or more as a large screen
// (tablets, unfolded foldables). Android 16 ignores orientation locks there.
const LARGE_SCREEN_MIN_DP = 600;

export function isLargeScreen(): boolean {
  const { width, height } = Dimensions.get("screen");
  return Math.min(width, height) >= LARGE_SCREEN_MIN_DP;
}

// The manifest no longer locks orientation, so Play sees no large screen
// restriction. Phones are kept in portrait here at runtime instead, and
// large screens rotate freely.
export async function applyDefaultOrientation(): Promise<void> {
  try {
    if (isLargeScreen()) {
      await ScreenOrientation.unlockAsync();
    } else {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    }
  } catch {
    // Unsupported (e.g. some web browsers): leave orientation as it is.
  }
}
