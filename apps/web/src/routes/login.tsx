import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { LoginPage } from "@/features/auth/pages/login";
import { safeRedirect } from "@/shared/auth/redirect";
import { SESSION_QUERY_KEY, sessionQueryOptions } from "@/shared/auth/session";

const NOTICES = {
  "password-updated": "passwordUpdated",
  "account-deleted": "accountDeleted",
} as const;

export const Route = createFileRoute("/login")({
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
    error: z.string().optional().catch(undefined),
    notice: z.enum(["password-updated", "account-deleted"]).optional().catch(undefined),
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

  function noticeFor() {
    if (error === "TOKEN_EXPIRED" || error === "INVALID_TOKEN") {
      return "invalidLink";
    }

    if (error === "email_not_verified") {
      return "emailNotVerified";
    }

    if (error) {
      return "socialFailed";
    }

    return notice && NOTICES[notice];
  }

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
      notice={noticeFor()}
      redirectTo={safeRedirect(target)}
      onSignedIn={signedIn}
      onConfirmationSent={confirmationSent}
    />
  );
}
