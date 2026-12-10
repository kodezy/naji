import { type RenderOptions, type RenderResult, render } from "@testing-library/react";
import type { ReactElement } from "react";

import type { Locale } from "@/shared/i18n/locale";
import { setLocale } from "@/shared/i18n/store";

export function renderWithLocale(
  ui: ReactElement,
  locale: Locale = "en-US",
  options?: Omit<RenderOptions, "wrapper">,
): RenderResult {
  setLocale(locale);

  return render(ui, options);
}
