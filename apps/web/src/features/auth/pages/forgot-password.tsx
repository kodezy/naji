import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AuthCard } from "@/features/auth/components/auth-card";
import { EmailEmphasis } from "@/features/auth/components/email-emphasis";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { SuccessCheck } from "@/features/auth/components/success-check";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";

export function ForgotPasswordPage() {
  const { t } = useTranslation("auth");
  const [sentTo, setSentTo] = useState<string>();

  async function requestReset({ email }: { email: string }) {
    const { error } = await authClient.requestPasswordReset({ email });

    if (error) {
      return authClientErrorMessage(error, t("couldNotSendLink"));
    }

    setSentTo(email);
  }

  const footer = (
    <Link to="/login" className="text-foreground underline underline-offset-4">
      {t("backToSignIn")}
    </Link>
  );

  if (sentTo !== undefined) {
    return (
      <AuthCard
        mark={<SuccessCheck />}
        centered
        title={t("checkEmailTitle")}
        description={<EmailEmphasis i18nKey="forgotSentDescription" email={sentTo} />}
        footer={footer}
      />
    );
  }

  return (
    <AuthCard title={t("forgotTitle")} description={t("forgotDescription")} footer={footer}>
      <ForgotPasswordForm onSubmit={requestReset} />
    </AuthCard>
  );
}
