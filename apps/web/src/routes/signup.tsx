import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";

import { SignUpPage } from "@/pages/signup";
import { authClient } from "@/shared/auth/client";

export const Route = createFileRoute("/signup")({
  beforeLoad: async () => {
    const { data } = await authClient.getSession();

    if (data) {
      throw redirect({ to: "/" });
    }
  },
  component: SignUpRoute,
});

function SignUpRoute() {
  const router = useRouter();

  return <SignUpPage onSignedUp={() => router.history.push("/")} />;
}
