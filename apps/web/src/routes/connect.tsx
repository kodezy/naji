import { createFileRoute, redirect } from "@tanstack/react-router";

import { ConnectPage } from "@/features/auth/pages/connect";
import { authClient } from "@/shared/auth/client";
import { SESSION_QUERY_KEY, sessionQueryOptions } from "@/shared/auth/session";

export const Route = createFileRoute("/connect")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions);

    if (!session) {
      throw redirect({ href: `/login${location.searchStr}` });
    }

    return { email: session.user.email };
  },
  component: ConnectRoute,
});

function ConnectRoute() {
  const { email, queryClient } = Route.useRouteContext();

  async function notYou() {
    await authClient.signOut();
    queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
    window.location.assign(`/login${window.location.search}`);
  }

  return (
    <ConnectPage
      search={window.location.search}
      email={email}
      onNavigate={(url) => window.location.assign(url)}
      onNotYou={() => void notYou()}
      onOpenNaji={() => window.location.assign("/")}
    />
  );
}
