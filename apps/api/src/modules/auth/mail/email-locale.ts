import { EMAIL_LOCALES, type EmailLocale, LOCALE_HEADER } from "@naji/schemas";
import { addOAuthServerContext, getOAuthState } from "better-auth/api";

const DEFAULT_EMAIL_LOCALE: EmailLocale = "pt-BR";

export function emailLocale(request: Request | undefined): EmailLocale {
  return supportedLocale(request?.headers.get(LOCALE_HEADER));
}

export async function keepLocaleForCallback(request: Request | undefined): Promise<void> {
  await addOAuthServerContext({ emailLocale: emailLocale(request) });
}

export async function verificationEmailLocale(request: Request | undefined): Promise<EmailLocale> {
  const state = await getOAuthState();

  return state ? supportedLocale(state.serverContext?.emailLocale) : emailLocale(request);
}

function supportedLocale(value: unknown): EmailLocale {
  return EMAIL_LOCALES.find((locale) => locale === value) ?? DEFAULT_EMAIL_LOCALE;
}
