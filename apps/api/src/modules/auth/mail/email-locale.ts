import { LOCALE_HEADER, LOCALES, type Locale } from "@naji/schemas";
import { addOAuthServerContext, getOAuthState } from "better-auth/api";

const DEFAULT_EMAIL_LOCALE: Locale = "pt-BR";

export function emailLocale(request: Pick<Request, "headers"> | undefined): Locale {
  return supportedLocale(request?.headers.get(LOCALE_HEADER));
}

export async function keepLocaleForCallback(request: Request | undefined): Promise<void> {
  await addOAuthServerContext({ emailLocale: emailLocale(request) });
}

export async function verificationEmailLocale(request: Request | undefined): Promise<Locale> {
  const state = await getOAuthState();

  return state ? supportedLocale(state.serverContext?.emailLocale) : emailLocale(request);
}

function supportedLocale(value: unknown): Locale {
  return LOCALES.find((locale) => locale === value) ?? DEFAULT_EMAIL_LOCALE;
}
