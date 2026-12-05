import { signUpSchema } from "@naji/schemas";
import { Link } from "@tanstack/react-router";

import { AuthCard } from "@/components/auth/auth-card";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { authClient } from "@/shared/auth/client";

type SignUpPageProps = {
  onSignedUp: () => void;
};

export function SignUpPage({ onSignedUp }: SignUpPageProps) {
  async function signUp(values: { email: string; password: string }) {
    const { error } = await authClient.signUp.email({
      ...values,
      name: values.email.slice(0, values.email.indexOf("@")),
    });

    if (error) {
      return error.message ?? "Could not create the account";
    }

    onSignedUp();
  }

  return (
    <AuthCard
      title="Create your account"
      description="Start tracking stock and profit."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <CredentialsForm
        schema={signUpSchema}
        submitLabel="Create account"
        passwordAutoComplete="new-password"
        onSubmit={signUp}
      />
    </AuthCard>
  );
}
