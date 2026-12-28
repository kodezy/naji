import { createFileRoute, redirect } from "@tanstack/react-router";

import { ForgotPasswordPage } from "@/features/auth/forgot-password-page";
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
