import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";

import { SignUpPage } from "@/features/auth/pages/sign-up";
import { sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/signup")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (session) {
      throw redirect({ to: "/" });
    }
  },
  component: SignUpRoute,
});

function SignUpRoute() {
  const router = useRouter();

  function created(email: string) {
    void router.navigate({ to: "/check-email", search: { email } });
  }

  return <SignUpPage onCreated={created} />;
}
