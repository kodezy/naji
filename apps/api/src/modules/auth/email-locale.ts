import { EMAIL_LOCALES, type EmailLocale, LOCALE_HEADER } from "@naji/schemas";

const DEFAULT_EMAIL_LOCALE: EmailLocale = "pt-BR";

export function emailLocale(request: Request | undefined): EmailLocale {
  const requested = request?.headers.get(LOCALE_HEADER);

  return EMAIL_LOCALES.find((locale) => locale === requested) ?? DEFAULT_EMAIL_LOCALE;
}
