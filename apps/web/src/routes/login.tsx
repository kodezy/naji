import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { LoginPage } from "@/pages/login";
import { safeRedirect } from "@/shared/auth/redirect";
import { SESSION_QUERY_KEY, sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
    error: z.enum(["TOKEN_EXPIRED", "INVALID_TOKEN"]).optional().catch(undefined),
    notice: z.literal("password-updated").optional().catch(undefined),
  }),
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
  const { redirect: target, error, notice } = Route.useSearch();

  function signedIn(authorizationUrl?: string) {
    queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });

    if (authorizationUrl) {
      window.location.assign(authorizationUrl);

      return;
    }

    router.history.push(safeRedirect(target));
  }

  function confirmationSent(email: string) {
    void router.navigate({ to: "/check-email", search: { email } });
  }

  return (
    <LoginPage
      notice={error ? "invalidLink" : notice ? "passwordUpdated" : undefined}
      onSignedIn={signedIn}
      onConfirmationSent={confirmationSent}
    />
  );
}
