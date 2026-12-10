import { createRouter } from "@tanstack/react-router";

import { createQueryClient } from "@/app/query-client";
import { routeTree } from "@/app/routeTree.gen";
import { endSession } from "@/app/session-expired";

export const queryClient = createQueryClient(() => void endSession(router, queryClient));

export const router = createRouter({ routeTree, scrollRestoration: true, context: { queryClient } });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
