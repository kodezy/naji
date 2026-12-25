import type { ReferenceNames } from "@naji/schemas";

import type { Locale } from "@/shared/i18n/locale";

export function referenceName(names: ReferenceNames, locale: Locale): string {
  return names[locale] ?? names["en-US"];
}
