import { useT } from "@/lib/i18n";
import { Chip } from "./Chip";

/** A genre chip that runs a search for that genre. Shared by Home and Search so they match. */
export function GenreChip({ genre, onPress }: { genre: string; onPress: () => void }) {
  const { t } = useT();
  return <Chip label={genre} onPress={onPress} accessibilityLabel={t("search.searchFor", { term: genre })} />;
}
