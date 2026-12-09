import { signInSchema } from "@naji/schemas";
import { Link } from "@tanstack/react-router";

import { AuthCard } from "@/components/auth/auth-card";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";

type LoginPageProps = {
  onSignedIn: () => void;
};

export function LoginPage({ onSignedIn }: LoginPageProps) {
  async function signIn(values: { email: string; password: string }) {
    const { error } = await authClient.signIn.email(values);

    if (error) {
      return authClientErrorMessage(error, "Could not sign in");
    }

    onSignedIn();
  }

  return (
    <AuthCard
      title="Sign in"
      description="Access your stock and trades."
      footer={
        <>
          No account yet?{" "}
          <Link to="/signup" className="text-foreground underline underline-offset-4">
            Create one
          </Link>
        </>
      }
    >
      <CredentialsForm
        schema={signInSchema}
        submitLabel="Sign in"
        passwordAutoComplete="current-password"
        onSubmit={signIn}
      />
    </AuthCard>
  );
}
