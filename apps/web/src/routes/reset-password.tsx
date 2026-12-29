import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { ResetPasswordPage } from "@/features/auth/pages/reset-password";
import { SESSION_QUERY_KEY } from "@/shared/auth/session";

export const Route = createFileRoute("/reset-password")({
  validateSearch: z.object({ token: z.string().optional().catch(undefined) }),
  component: ResetPasswordRoute,
});

function ResetPasswordRoute() {
  const router = useRouter();
  const { queryClient } = Route.useRouteContext();
  const { token } = Route.useSearch();

  function reset() {
    queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
    void router.navigate({ to: "/login", search: { notice: "password-updated" } });
  }

  return <ResetPasswordPage token={token} onReset={reset} />;
}
