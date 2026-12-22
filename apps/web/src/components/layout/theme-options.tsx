import { useTranslation } from "react-i18next";

import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { setTheme, useTheme } from "@/shared/theme/store";
import { isTheme, THEMES } from "@/shared/theme/theme";

export function ThemeOptions() {
  const { t } = useTranslation("common");
  const theme = useTheme();

  return (
    <DropdownMenuRadioGroup
      value={theme}
      onValueChange={(value) => {
        if (isTheme(value)) {
          setTheme(value);
        }
      }}
    >
      {THEMES.map((option) => (
        <DropdownMenuRadioItem key={option} value={option} onSelect={(event) => event.preventDefault()}>
          {t(`themes.${option}`)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
