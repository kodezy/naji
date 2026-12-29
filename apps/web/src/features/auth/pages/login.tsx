import { signInSchema } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Reveal } from "@/components/effects/reveal";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { CredentialsForm } from "@/features/auth/components/credentials-form";
import { EmailEmphasis } from "@/features/auth/components/email-emphasis";
import { SocialSignIn } from "@/features/auth/components/social-sign-in";
import { authorizationRedirect } from "@/features/auth/utils/oauth-request";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { notifyError } from "@/shared/feedback/notify";

type LoginNotice = "invalidLink" | "passwordUpdated" | "accountDeleted" | "socialFailed" | "emailNotVerified";

type LoginPageProps = {
  notice?: LoginNotice;
  redirectTo: string;
  onSignedIn: (authorizationUrl?: string) => void;
  onConfirmationSent: (email: string) => void;
};

export function LoginPage({ notice, redirectTo, onSignedIn, onConfirmationSent }: LoginPageProps) {
  const { t } = useTranslation("auth");
  const [unverifiedEmail, setUnverifiedEmail] = useState<string>();
  const [sending, setSending] = useState(false);

  async function signIn(values: { email: string; password: string }) {
    setUnverifiedEmail(undefined);

    const { data, error } = await authClient.signIn.email(values);

    if (error?.code === "EMAIL_NOT_VERIFIED") {
      setUnverifiedEmail(values.email);

      return;
    }

    if (error) {
      return authClientErrorMessage(error, t("couldNotSignIn"));
    }

    onSignedIn(authorizationRedirect(data));
  }

  async function sendConfirmation(email: string) {
    setSending(true);

    try {
      const { error } = await authClient.sendVerificationEmail({ email });

      if (error) {
        notifyError(authClientErrorMessage(error, t("couldNotResend")));

        return;
      }

      onConfirmationSent(email);
    } finally {
      setSending(false);
    }
  }

  return (
    <AuthCard
      title={t("signInTitle")}
      description={noticeText(notice, t) ?? t("signInDescription")}
      footer={
        <>
          {t("noAccount")}{" "}
          <Link to="/signup" className="text-foreground underline underline-offset-4">
            {t("signUpLink")}
          </Link>
        </>
      }
    >
      <CredentialsForm
        schema={signInSchema}
        submitLabel={t("signInSubmit")}
        passwordAutoComplete="current-password"
        belowPassword={
          <Link
            to="/forgot-password"
            className="-mt-2 self-end text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {t("forgotPassword")}
          </Link>
        }
        onSubmit={signIn}
      />

      {unverifiedEmail && (
        <Reveal className="mt-4">
          <div role="status" className="flex flex-col gap-3 rounded-md border border-border p-3 text-sm">
            <p>
              <EmailEmphasis i18nKey="unverifiedPrompt" email={unverifiedEmail} />
            </p>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={sending}
              onClick={() => sendConfirmation(unverifiedEmail)}
            >
              {sending && <Loader2 className="animate-spin" />}
              {t("sendConfirmation")}
            </Button>
          </div>
        </Reveal>
      )}

      <SocialSignIn callbackURL={redirectTo} />
    </AuthCard>
  );
}

function noticeText(
  notice: LoginNotice | undefined,
  t: (
    key:
      | "signInInvalidLink"
      | "signInPasswordUpdated"
      | "signInAccountDeleted"
      | "signInSocialFailed"
      | "signInEmailNotVerified",
  ) => string,
) {
  if (notice === "invalidLink") {
    return t("signInInvalidLink");
  }

  if (notice === "passwordUpdated") {
    return t("signInPasswordUpdated");
  }

  if (notice === "accountDeleted") {
    return t("signInAccountDeleted");
  }

  if (notice === "socialFailed") {
    return t("signInSocialFailed");
  }

  if (notice === "emailNotVerified") {
    return t("signInEmailNotVerified");
  }
}
