import { displayName, type SignUpInput } from "@naji/schemas";
import { Link } from "@tanstack/react-router";

import { AuthCard } from "@/components/auth/auth-card";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";

type SignUpPageProps = {
  onSignedUp: () => void;
};

export function SignUpPage({ onSignedUp }: SignUpPageProps) {
  async function signUp(values: SignUpInput) {
    const { error } = await authClient.signUp.email({
      email: values.email,
      password: values.password,
      name: displayName(values.firstName, values.lastName),
    });

    if (error) {
      return authClientErrorMessage(error, "Could not create the account");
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
      <SignUpForm onSubmit={signUp} />
    </AuthCard>
  );
}
