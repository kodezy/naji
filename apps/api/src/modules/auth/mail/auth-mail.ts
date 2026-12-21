import { Logger } from "@nestjs/common";

import type { MailMessage, MailSender } from "../../../shared/mail/mail.js";
import { existingAccountEmail, resetPasswordEmail, verificationEmail } from "./auth-emails.js";
import { emailLocale } from "./email-locale.js";

const VERIFICATION_CALLBACK = "/login";
const RESET_PASSWORD_CALLBACK = "/reset-password";

type Recipient = { email: string };
type Delivery = { user: Recipient; url: string };

const logger = new Logger("AuthMail");

export function createAuthMail(mail: MailSender, appUrl: string) {
  function dispatch(to: string, email: Pick<MailMessage, "subject" | "html" | "text">): Promise<void> {
    mail.send({ to, ...email }).catch((error: unknown) => {
      logger.error(`Could not send "${email.subject}"`, error instanceof Error ? error.stack : String(error));
    });

    return Promise.resolve();
  }

  return {
    sendVerificationEmail({ user, url }: Delivery, request?: Request): Promise<void> {
      return dispatch(user.email, verificationEmail(emailLocale(request), withCallback(url, VERIFICATION_CALLBACK)));
    },

    sendResetPassword({ user, url }: Delivery, request?: Request): Promise<void> {
      return dispatch(user.email, resetPasswordEmail(emailLocale(request), withCallback(url, RESET_PASSWORD_CALLBACK)));
    },

    onExistingUserSignUp({ user }: { user: Recipient }, request?: Request): Promise<void> {
      const signIn = new URL("/login", appUrl).toString();
      const forgotPassword = new URL("/forgot-password", appUrl).toString();

      return dispatch(user.email, existingAccountEmail(emailLocale(request), signIn, forgotPassword));
    },
  };
}

function withCallback(url: string, callbackURL: string): string {
  const link = new URL(url);

  link.searchParams.set("callbackURL", callbackURL);

  return link.toString();
}
