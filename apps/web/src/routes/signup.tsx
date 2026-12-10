import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";

import { SignUpPage } from "@/pages/signup";
import { SESSION_QUERY_KEY, sessionQueryOptions } from "@/shared/auth/session";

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
  const { queryClient } = Route.useRouteContext();

  function signedUp() {
    queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
    router.history.push("/");
  }

  return <SignUpPage onSignedUp={signedUp} />;
}
