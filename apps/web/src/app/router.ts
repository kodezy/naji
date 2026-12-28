import { createRouter } from "@tanstack/react-router";

import { LoadErrorPage } from "@/app/load-error-page";
import { NotFoundPage } from "@/app/not-found-page";
import { createQueryClient } from "@/app/query-client";
import { routeTree } from "@/app/routeTree.gen";
import { endSession } from "@/app/session-expired";
import { gameScopeSearchCodec } from "@/shared/filters/search";

export const queryClient = createQueryClient(() => void endSession(router, queryClient));

export const router = createRouter({
  routeTree,
  ...gameScopeSearchCodec,
  scrollRestoration: true,
  defaultErrorComponent: LoadErrorPage,
  defaultNotFoundComponent: NotFoundPage,
  context: { queryClient },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
