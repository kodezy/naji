import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { routeTree } from "@/app/routeTree.gen";
import { endSession } from "@/app/session-expired";
import { authClient } from "@/shared/auth/client";

vi.mock("@/shared/auth/client", () => ({
  authClient: { getSession: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);

async function loadedRouter(path: string, queryClient: QueryClient) {
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  await router.load();

  return router;
}

describe("endSession", () => {
  beforeEach(() => {
    getSession.mockReset();
    getSession.mockResolvedValue({ data: { user: { id: "1" } }, error: null } as never);
  });

  it("clears the cache and sends the person to sign in with the page they were on", async () => {
    const queryClient = new QueryClient();
    const router = await loadedRouter("/inventory?tab=low", queryClient);
    queryClient.setQueryData(["inventory"], [1]);
    getSession.mockResolvedValue({ data: null, error: null } as never);

    await endSession(router, queryClient);

    expect(queryClient.getQueryData(["inventory"])).toBeUndefined();
    expect(queryClient.getQueryData(["session"])).toBeUndefined();
    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toEqual({ redirect: "/inventory?tab=low" });
  });

  it("handles several failures at once with one sign-in check", async () => {
    const queryClient = new QueryClient();
    const router = await loadedRouter("/inventory", queryClient);
    getSession.mockClear();
    getSession.mockResolvedValue({ data: null, error: null } as never);

    await Promise.all([
      endSession(router, queryClient),
      endSession(router, queryClient),
      endSession(router, queryClient),
    ]);

    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.status).toBe("idle");
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  it("stays on a public page", async () => {
    getSession.mockResolvedValue({ data: null, error: null } as never);
    const queryClient = new QueryClient();
    const router = await loadedRouter("/signup", queryClient);

    await endSession(router, queryClient);

    expect(router.state.location.pathname).toBe("/signup");
  });
});
