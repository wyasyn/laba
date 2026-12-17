import { WARMUP_SOURCE, WARMUP_STYLE } from "@/constants/contants";
import { clsx, type ClassValue } from "clsx";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Video from "react-native-video";
import { twMerge } from "tailwind-merge";

export function VideoWarmup({ onReady }: { onReady: () => void }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestIdleCallback(() => setMounted(true), { timeout: 2000 });
    return () => cancelIdleCallback(id);
  }, []);

  if (!mounted) return null;

  return (
    <View pointerEvents="none" className="absolute h-px w-px opacity-0">
      <Video
        source={WARMUP_SOURCE}
        paused
        muted
        repeat={false}
        playInBackground={false}
        playWhenInactive={false}
        onLoad={onReady}
        onError={onReady}
        style={WARMUP_STYLE}
      />
    </View>
  );
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
