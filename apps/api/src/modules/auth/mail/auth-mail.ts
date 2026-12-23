import { Logger } from "@nestjs/common";

import type { MailMessage } from "../../../shared/mail/mail.js";
import type { MailQueue } from "../../../shared/mail/mail-queue.js";
import { WEB_PATHS } from "../web-paths.js";
import { existingAccountEmail, resetPasswordEmail, verificationEmail } from "./auth-emails.js";
import { emailLocale, verificationEmailLocale } from "./email-locale.js";

const PASSWORD_SIGN_IN_PATH = "/sign-in/email";

const logger = new Logger("AuthMail");

type Recipient = { email: string };
type Delivery = { user: Recipient; url: string };

export function createAuthMail(mail: MailQueue, appUrl: string) {
  function dispatch(to: string, email: Pick<MailMessage, "subject" | "html" | "text">): Promise<void> {
    mail.enqueue({ to, ...email }).catch((error: unknown) => {
      logger.error(`Could not queue "${email.subject}"`, error instanceof Error ? error.stack : String(error));
    });

    return Promise.resolve();
  }

  return {
    async sendVerificationEmail({ user, url }: Delivery, request?: Request): Promise<void> {
      if (isPasswordSignIn(request)) {
        return;
      }

      const locale = await verificationEmailLocale(request);

      await dispatch(user.email, verificationEmail(locale, withCallback(url, WEB_PATHS.login)));
    },

    sendResetPassword({ user, url }: Delivery, request?: Request): Promise<void> {
      return dispatch(user.email, resetPasswordEmail(emailLocale(request), withCallback(url, WEB_PATHS.resetPassword)));
    },

    onExistingUserSignUp({ user }: { user: Recipient }, request?: Request): Promise<void> {
      const signIn = new URL(WEB_PATHS.login, appUrl).toString();
      const forgotPassword = new URL(WEB_PATHS.forgotPassword, appUrl).toString();

      return dispatch(user.email, existingAccountEmail(emailLocale(request), signIn, forgotPassword));
    },
  };
}

function isPasswordSignIn(request: Request | undefined): boolean {
  return request !== undefined && new URL(request.url).pathname.endsWith(PASSWORD_SIGN_IN_PATH);
}

function withCallback(url: string, callbackURL: string): string {
  const link = new URL(url);

  link.searchParams.set("callbackURL", callbackURL);

  return link.toString();
}
