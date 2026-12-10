import { signInSchema } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { AuthCard } from "@/components/auth/auth-card";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";

type LoginPageProps = {
  onSignedIn: () => void;
};

export function LoginPage({ onSignedIn }: LoginPageProps) {
  const { t } = useTranslation("auth");

  async function signIn(values: { email: string; password: string }) {
    const { error } = await authClient.signIn.email(values);

    if (error) {
      return authClientErrorMessage(error, t("couldNotSignIn"));
    }

    onSignedIn();
  }

  return (
    <AuthCard
      title={t("signInTitle")}
      description={t("signInDescription")}
      footer={
        <>
          {t("noAccount")}{" "}
          <Link to="/signup" className="text-foreground underline underline-offset-4">
            {t("createOne")}
          </Link>
        </>
      }
    >
      <CredentialsForm
        schema={signInSchema}
        submitLabel={t("signInSubmit")}
        passwordAutoComplete="current-password"
        onSubmit={signIn}
      />
    </AuthCard>
  );
}
