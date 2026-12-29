import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { DeleteAccountPage } from "@/features/auth/pages/delete-account";
import { sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/delete-account")({
  validateSearch: z.object({ token: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (!session) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }

    return { email: session.user.email };
  },
  component: DeleteAccountRoute,
});

function DeleteAccountRoute() {
  const router = useRouter();
  const { email, queryClient } = Route.useRouteContext();
  const { token } = Route.useSearch();

  function deleted() {
    queryClient.clear();
    void router.navigate({ to: "/login", search: { notice: "account-deleted" } });
  }

  return (
    <DeleteAccountPage
      token={token}
      email={email}
      onDeleted={deleted}
      onOpenNaji={() => void router.navigate({ to: "/" })}
    />
  );
}
