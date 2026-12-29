import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { CheckEmailPage } from "@/features/auth/pages/check-email";
import { sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/check-email")({
  validateSearch: z.object({ email: z.string().catch("") }),
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (session) {
      throw redirect({ to: "/" });
    }

    if (!search.email) {
      throw redirect({ to: "/login" });
    }
  },
  component: CheckEmailRoute,
});

function CheckEmailRoute() {
  const { email } = Route.useSearch();

  return <CheckEmailPage email={email} />;
}
