import type { Station } from "@/lib/schemas";
import { useNetworkStore } from "@/stores/useNetworkStore";
import { useStationStore } from "@/stores/useStationStore";
import { Image } from "expo-image";
import { InteractionManager } from "react-native";

/** Cards per list that are on screen, or one swipe away, when it first opens. */
const PER_LIST = 12;

function logosOf(stations: Station[]) {
  return stations.slice(0, PER_LIST).flatMap((s) => (s.logo ? [s.logo] : []));
}

/**
 * Loads the logos the first screens show (home's featured row, the top of the TV
 * and Radio grids) into the image cache while the app is idle, so those cards
 * draw with their logo instead of fading it in once they're opened. Only the
 * first rows: the full catalogue would cost real mobile data.
 */
export function prefetchFirstArtwork() {
  let done = false;

  const run = () => {
    const { stations, featuredStations, tvStations, radioStations } = useStationStore.getState();
    if (done || stations.length === 0 || !useNetworkStore.getState().isOnline) return false;
    done = true;
    const urls = [
      ...new Set([...logosOf(featuredStations), ...logosOf(tvStations), ...logosOf(radioStations)]),
    ];
    InteractionManager.runAfterInteractions(() => {
      void Image.prefetch(urls, "memory-disk").catch(() => {});
    });
    return true;
  };

  if (run()) return () => {};
  const unsubscribe = useStationStore.subscribe(() => {
    if (run()) unsubscribe();
  });
  return unsubscribe;
}
