import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";

type ResetPasswordPageProps = {
  token?: string;
  onReset: () => void;
};

export function ResetPasswordPage({ token, onReset }: ResetPasswordPageProps) {
  const { t } = useTranslation("auth");
  const [rejected, setRejected] = useState(false);

  async function resetPassword(newPassword: string) {
    const { error } = await authClient.resetPassword({ newPassword, token: token ?? "" });

    if (error?.code === "INVALID_TOKEN") {
      setRejected(true);

      return;
    }

    if (error) {
      return authClientErrorMessage(error, t("couldNotResetPassword"));
    }

    onReset();
  }

  if (token === undefined || rejected) {
    return (
      <AuthCard
        title={t("invalidLinkTitle")}
        description={t("invalidLinkDescription")}
        footer={
          <Link to="/login" className="text-foreground underline underline-offset-4">
            {t("backToSignIn")}
          </Link>
        }
      >
        <Button asChild className="w-full">
          <Link to="/forgot-password">{t("requestNewLink")}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("resetTitle")}
      description={t("resetDescription")}
      footer={
        <Link to="/login" className="text-foreground underline underline-offset-4">
          {t("backToSignIn")}
        </Link>
      }
    >
      <ResetPasswordForm onSubmit={resetPassword} />
    </AuthCard>
  );
}
