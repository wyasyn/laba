import { AudioEngine } from "@/components/audio/AudioEngine";
import { OfflineBanner } from "@/components/OfflineBanner";
import { watchCarLibrary } from "@/lib/carSync";
import { watchCloudSync } from "@/lib/cloudSync";
import { watchListening } from "@/lib/listenTracker";
import { applyDefaultOrientation } from "@/lib/orientation";
import { setupTrackPlayer } from "@/lib/trackPlayerSetup";
import { useTheme, useThemeVars } from "@/lib/useTheme";
import { VideoWarmup } from "@/lib/utils";
import { watchAuth } from "@/stores/useAuthStore";
import { useBackupInviteStore } from "@/stores/useBackupInviteStore";
import { useFavouritesStore } from "@/stores/useFavouritesStore";
import { useLocaleStore } from "@/stores/useLocaleStore";
import { watchNetwork } from "@/stores/useNetworkStore";
import { useOnboardingStore } from "@/stores/useOnboardingStore";
import { useRecentsStore } from "@/stores/useRecentsStore";
import { useStationStore } from "@/stores/useStationStore";
import { useTasteStore } from "@/stores/useTasteStore";
import { useThemeStore } from "@/stores/useThemeStore";
import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Dimensions, Platform, View } from "react-native";

function InitialLayout() {
  const { resolved, colors } = useTheme();
  const themeVars = useThemeVars();
  const themeLoaded = useThemeStore((s) => s.isLoaded);
  const onboardingLoaded = useOnboardingStore((s) => s.isLoaded);

  const [warmupDone, setWarmupDone] = useState(false);

  const fetchStations = useStationStore((s) => s.fetchStations);
  const hydrateFavourites = useFavouritesStore((s) => s.hydrate);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const hydrateOnboarding = useOnboardingStore((s) => s.hydrate);
  const hydrateRecents = useRecentsStore((s) => s.hydrate);
  const hydrateLocale = useLocaleStore((s) => s.hydrate);
  const hydrateTaste = useTasteStore((s) => s.hydrate);

  useEffect(() => {
    void Promise.all([
      fetchStations(),
      hydrateFavourites(),
      hydrateTheme(),
      hydrateOnboarding(),
      hydrateRecents(),
      hydrateLocale(),
      hydrateTaste(),
      useBackupInviteStore.getState().hydrate(),
      setupTrackPlayer(),
    ]);
  }, [fetchStations, hydrateFavourites, hydrateTheme, hydrateOnboarding, hydrateRecents, hydrateLocale, hydrateTaste]);

  // Portrait on phones, free rotation on large screens. Re-applied when a
  // foldable opens or closes, since that changes which one it is.
  useEffect(() => {
    void applyDefaultOrientation();
    const sub = Dimensions.addEventListener("change", () => {
      void applyDefaultOrientation();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => watchNetwork(), []);
  useEffect(() => watchCarLibrary(), []);
  useEffect(() => watchListening(), []);
  // Sync first, so it sees the session that watchAuth reports.
  useEffect(() => watchCloudSync(), []);
  useEffect(() => watchAuth(), []);

  // Fonts are embedded natively (expo-font config plugin), so the only things
  // worth holding the splash for are the theme and the first route decision.
  const ready = themeLoaded && onboardingLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const contentStyle = { backgroundColor: colors.background };

  return (
    <View style={themeVars} className="flex-1 bg-background">
      <StatusBar style={resolved === "light" ? "dark" : "light"} />
      {!warmupDone && <VideoWarmup onReady={() => setWarmupDone(true)} />}
      <AudioEngine />
      <Stack screenOptions={{ headerShown: false, contentStyle }}>
        <Stack.Screen name="index" options={{ animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen
          name="station/[id]"
          options={{
            presentation: "card",
            animation: Platform.OS === "ios" ? "slide_from_bottom" : "fade_from_bottom",
            gestureEnabled: true,
            gestureDirection: "vertical",
          }}
        />
        <Stack.Screen name="search" options={{ animation: "fade_from_bottom" }} />
        {/* ios_from_right slides the new screen in with a parallax on the old
            one, smoother than the stock Android slide. */}
        <Stack.Screen name="favourites" options={{ animation: "ios_from_right", gestureEnabled: true }} />
        <Stack.Screen name="account" options={{ animation: "ios_from_right", gestureEnabled: true }} />
      </Stack>
      <OfflineBanner />
    </View>
  );
}

export default InitialLayout;
