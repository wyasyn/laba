import { useNavigation } from "expo-router";
import { useEffect, useState } from "react";

/** The native stack's transition events, which the generic navigation type doesn't list. */
type TransitionNavigation = {
  addListener: (
    type: "transitionEnd",
    callback: (e: { data?: { closing?: boolean } }) => void,
  ) => () => void;
};

/** Longest a push animation runs, so a screen that never gets the event still fills in. */
const FALLBACK_MS = 650;

/**
 * False while this screen is still animating in. Heavy children (video players,
 * WebViews, lists) can wait for it so the push animation gets the frames to itself
 * and stays smooth, then mount once the screen has settled.
 */
export function useTransitionDone() {
  const navigation = useNavigation() as unknown as TransitionNavigation;
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;
    const unsubscribe = navigation.addListener("transitionEnd", (e) => {
      if (!e.data?.closing) setDone(true);
    });
    const fallback = setTimeout(() => setDone(true), FALLBACK_MS);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation, done]);

  return done;
}
