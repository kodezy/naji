import { LOCALES } from "@naji/schemas";

import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { isLocale, LOCALE_CONFIG } from "@/shared/i18n/locale";
import { setLocale, useLocale } from "@/shared/i18n/store";

export function LocaleOptions() {
  const locale = useLocale();

  return (
    <DropdownMenuRadioGroup
      value={locale}
      onValueChange={(value) => {
        if (isLocale(value)) {
          setLocale(value);
        }
      }}
    >
      {LOCALES.map((option) => (
        <DropdownMenuRadioItem key={option} value={option} onSelect={(event) => event.preventDefault()}>
          {LOCALE_CONFIG[option].label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
