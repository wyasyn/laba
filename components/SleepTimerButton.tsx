import { PressableScale } from "@/components/ui/PressableScale";
import { Sheet, SheetOption } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/motion";
import { useTheme } from "@/lib/useTheme";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { Tick02Icon, Timer02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";

const OPTIONS = [15, 30, 45, 60, 90];

function formatLeft(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

/** Re-renders every second while `active`, returning the current time. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Pill under the radio controls: sets the sleep timer and counts it down. */
export function SleepTimerButton() {
  const { colors } = useTheme();
  const sleepUntil = usePlayerStore((s) => s.sleepUntil);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const [open, setOpen] = useState(false);
  const now = useNow(sleepUntil !== null);
  const { t } = useT();

  const active = sleepUntil !== null;
  const label = active ? t("sleep.active", { time: formatLeft(sleepUntil - now) }) : t("sleep.button");

  const choose = (minutes: number | null) => {
    haptic.select();
    setSleepTimer(minutes);
    setOpen(false);
  };

  return (
    <>
      <PressableScale
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={active ? t("sleep.changeLabel", { label }) : t("sleep.setLabel")}
        className={
          active
            ? "flex-row items-center gap-2 rounded-full bg-primary px-4 py-2.5"
            : "flex-row items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5"
        }
      >
        <HugeiconsIcon icon={Timer02Icon} size={16} color={active ? colors.onPrimary : colors.textSecondary} />
        <Text
          className={active ? "text-[13px] font-semibold" : "text-[13px] font-semibold text-text-secondary"}
          style={active ? { color: colors.onPrimary, fontVariant: ["tabular-nums"] } : undefined}
        >
          {label}
        </Text>
      </PressableScale>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        closeLabel={t("sleep.close")}
        title={t("sleep.button")}
        subtitle={t("sleep.subtitle")}
      >
        <View className="gap-1 px-4 pt-3">
          {OPTIONS.map((minutes) => (
            <SheetOption
              key={minutes}
              label={t("sleep.minutes", { count: minutes })}
              onPress={() => choose(minutes)}
              check={null}
            />
          ))}
          <SheetOption
            label={t("sleep.off")}
            selected={!active}
            onPress={() => choose(null)}
            check={<HugeiconsIcon icon={Tick02Icon} size={20} color={colors.primary} strokeWidth={2.2} />}
          />
        </View>
      </Sheet>
    </>
  );
}
