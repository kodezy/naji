import { createFileRoute, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (!session) {
      throw redirect({ to: "/login", search: location.href === "/" ? undefined : { redirect: location.href } });
    }
  },
  component: AppShell,
});
