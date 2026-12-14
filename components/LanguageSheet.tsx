import { Sheet, SheetOption } from "@/components/ui/Sheet";
import { LANGUAGE_NAMES, useT } from "@/lib/i18n";
import { haptic } from "@/lib/motion";
import { useTheme } from "@/lib/useTheme";
import { useLocaleStore, type LocalePreference } from "@/stores/useLocaleStore";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { View } from "react-native";

const CHOICES: LocalePreference[] = ["system", "en", "lg", "sw"];

/** Bottom sheet for picking the app language. */
export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { t } = useT();
  const preference = useLocaleStore((s) => s.preference);
  const setPreference = useLocaleStore((s) => s.setPreference);

  const choose = (next: LocalePreference) => {
    haptic.select();
    setPreference(next);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel={t("common.cancel")}
      title={t("settings.language")}
      subtitle={t("language.subtitle")}
    >
      <View className="gap-1 px-4 pt-3">
        {CHOICES.map((choice) => (
          <SheetOption
            key={choice}
            label={choice === "system" ? t("settings.languageSystem") : LANGUAGE_NAMES[choice]}
            selected={preference === choice}
            onPress={() => choose(choice)}
            check={<HugeiconsIcon icon={Tick02Icon} size={20} color={colors.primary} strokeWidth={2.2} />}
          />
        ))}
      </View>
    </Sheet>
  );
}
