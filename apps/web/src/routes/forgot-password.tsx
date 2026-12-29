import { createFileRoute, redirect } from "@tanstack/react-router";

import { ForgotPasswordPage } from "@/features/auth/pages/forgot-password";
import { sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/forgot-password")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (session) {
      throw redirect({ to: "/" });
    }
  },
  component: ForgotPasswordPage,
});
