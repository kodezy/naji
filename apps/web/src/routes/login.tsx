import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { LoginPage } from "@/pages/login";
import { safeRedirect } from "@/shared/auth/redirect";
import { SESSION_QUERY_KEY, sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (session) {
      throw redirect({ to: "/" });
    }
  },
  component: LoginRoute,
});

function LoginRoute() {
  const router = useRouter();
  const { queryClient } = Route.useRouteContext();
  const { redirect: target } = Route.useSearch();

  function signedIn() {
    queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
    router.history.push(safeRedirect(target));
  }

  return <LoginPage onSignedIn={signedIn} />;
}
