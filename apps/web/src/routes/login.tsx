import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { LoginPage } from "@/pages/login";
import { authClient } from "@/shared/auth/client";
import { safeRedirect } from "@/shared/auth/redirect";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: async () => {
    const { data } = await authClient.getSession();

    if (data) {
      throw redirect({ to: "/" });
    }
  },
  component: LoginRoute,
});

function LoginRoute() {
  const router = useRouter();
  const { redirect: target } = Route.useSearch();

  return <LoginPage onSignedIn={() => router.history.push(safeRedirect(target))} />;
}
