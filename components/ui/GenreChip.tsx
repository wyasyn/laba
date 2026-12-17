import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { useT } from "@/lib/i18n";
import { haptic } from "@/lib/motion";

/** A genre pill that runs a search for that genre. Shared by Home and Search so they match. */
export function GenreChip({ genre, onPress }: { genre: string; onPress: () => void }) {
  const { t } = useT();
  return (
    <PressableScale
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={t("search.searchFor", { term: genre })}
      className="rounded-full border border-border bg-surface px-4 py-2.5"
    >
      <Text className="text-[14px] font-medium capitalize">{genre}</Text>
    </PressableScale>
  );
}
