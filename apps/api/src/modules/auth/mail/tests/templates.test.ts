import { LOCALE_HEADER, LOCALES, type Locale } from "@naji/schemas";
import { describe, expect, it } from "vitest";

import { emailLocale } from "../email-locale.js";
import { accountDeletionEmail, existingAccountEmail, resetPasswordEmail, verificationEmail } from "../templates.js";

const URL = "https://naji.dev/api/auth/verify-email?token=a.b.c&callbackURL=%2Flogin";
const FORGOT_URL = "https://naji.dev/forgot-password";

const EXPIRY: Record<Locale, { verification: RegExp; reset: RegExp }> = {
  "pt-BR": { verification: /24 horas/, reset: /1 hora/ },
  "en-US": { verification: /24 hours/, reset: /1 hour/ },
};

const IGNORE: Record<Locale, RegExp> = {
  "pt-BR": /Se não foi você, ignore este e-mail/,
  "en-US": /If this wasn't you, ignore this email/,
};

describe.each(LOCALES)("emails in %s", (locale) => {
  it("confirms the address with the link, the expiry, and the ignore line", () => {
    const email = verificationEmail(locale, URL);

    expect(email.subject).not.toBe("");
    expect(email.text).toContain(URL);
    expect(email.html).toContain(`href="${URL.replaceAll("&", "&amp;")}"`);
    expect(email.html).toContain(`lang="${locale}"`);
    expect(email.text).toMatch(EXPIRY[locale].verification);
    expect(email.html).toMatch(EXPIRY[locale].verification);
    expect(email.text).toMatch(IGNORE[locale]);
    expect(email.html).toContain(">Naji<");
    expect(email.html).toContain(`>${URL.replaceAll("&", "&amp;")}</a>`);
  });

  it("resets the password with the link, the expiry, and the ignore line", () => {
    const email = resetPasswordEmail(locale, URL);

    expect(email.text).toContain(URL);
    expect(email.html).toContain("href=");
    expect(email.text).toMatch(EXPIRY[locale].reset);
    expect(email.html).toMatch(EXPIRY[locale].reset);
    expect(email.text).toMatch(IGNORE[locale]);
  });

  it("asks to confirm the deletion with the link, the expiry, and the ignore line", () => {
    const email = accountDeletionEmail(locale, URL);

    expect(email.text).toContain(URL);
    expect(email.html).toContain(`href="${URL.replaceAll("&", "&amp;")}"`);
    expect(email.text).toMatch(EXPIRY[locale].reset);
    expect(email.text).toMatch(IGNORE[locale]);
  });

  it("tells the owner of an existing account where to sign in and reset", () => {
    const email = existingAccountEmail(locale, URL, FORGOT_URL);

    expect(email.text).toContain(URL);
    expect(email.text).toContain(FORGOT_URL);
    expect(email.html).toContain(`href="${FORGOT_URL}"`);
    expect(email.html).not.toContain(`>${FORGOT_URL}<`);
    expect(email.text).toMatch(IGNORE[locale]);
  });
});

describe("email content", () => {
  it("uses different subjects for each locale", () => {
    expect(verificationEmail("pt-BR", URL).subject).not.toBe(verificationEmail("en-US", URL).subject);
  });

  it("escapes markup in the link", () => {
    const email = verificationEmail("en-US", 'https://naji.dev/?a="><script>');

    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&quot;&gt;&lt;script&gt;");
  });
});

describe("emailLocale", () => {
  function request(locale?: string): Request {
    return new Request("https://naji.dev", locale === undefined ? {} : { headers: { [LOCALE_HEADER]: locale } });
  }

  it.each(LOCALES)("reads %s from the header", (locale) => {
    expect(emailLocale(request(locale))).toBe(locale);
  });

  it.each([undefined, "fr-FR", ""])("falls back to pt-BR for %j", (header) => {
    expect(emailLocale(request(header))).toBe("pt-BR");
  });

  it("falls back to pt-BR without a request", () => {
    expect(emailLocale(undefined)).toBe("pt-BR");
  });
});
