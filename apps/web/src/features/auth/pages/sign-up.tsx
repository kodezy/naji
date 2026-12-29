import { displayName, type SignUpInput } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { AuthCard } from "@/features/auth/components/auth-card";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { SocialSignIn } from "@/features/auth/components/social-sign-in";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";

type SignUpPageProps = {
  onCreated: (email: string) => void;
};

export function SignUpPage({ onCreated }: SignUpPageProps) {
  const { t } = useTranslation("auth");

  async function signUp(values: SignUpInput) {
    const { error } = await authClient.signUp.email({
      email: values.email,
      password: values.password,
      name: displayName(values.firstName, values.lastName),
    });

    if (error) {
      return authClientErrorMessage(error, t("couldNotCreateAccount"));
    }

    onCreated(values.email);
  }

  return (
    <AuthCard
      title={t("signUpTitle")}
      description={t("signUpDescription")}
      footer={
        <>
          {t("hasAccount")}{" "}
          <Link to="/login" className="text-foreground underline underline-offset-4">
            {t("signInTitle")}
          </Link>
        </>
      }
    >
      <SignUpForm onSubmit={signUp} />
      <SocialSignIn callbackURL="/" />
    </AuthCard>
  );
}
