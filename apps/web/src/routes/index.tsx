import { createFileRoute, redirect } from "@tanstack/react-router";

import { LandingPage } from "@/features/landing/landing-page";
import { sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions).catch(() => null);

    if (session) {
      throw redirect({ to: "/performance" });
    }
  },
  component: LandingPage,
});
