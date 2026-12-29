import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { router } from "@/app/router";
import { routeTree } from "@/app/routeTree.gen";
import { authClient } from "@/shared/auth/client";

vi.mock("@/shared/auth/client", () => ({
  authClient: { getSession: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);

const session = { user: { id: "1", name: "Jane Doe", email: "jane@mail.com", image: null } };

function createTestRouter(initialPath: string) {
  return createRouter({
    routeTree,
    parseSearch: router.options.parseSearch,
    stringifySearch: router.options.stringifySearch,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
}

describe("router", () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it("does not preload routes on link intent", () => {
    expect(router.options.defaultPreload).toBeFalsy();
  });

  it("restores scroll when returning through history", () => {
    expect(router.options.scrollRestoration).toBe(true);
  });

  it("checks the session once while navigating between authenticated pages", async () => {
    getSession.mockResolvedValue({ data: session, error: null } as never);
    const testRouter = createTestRouter("/performance");

    await testRouter.load();
    await testRouter.navigate({ to: "/inventory" });
    await testRouter.navigate({ to: "/transactions" });
    await testRouter.navigate({ to: "/performance" });

    expect(testRouter.state.location.pathname).toBe("/performance");
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  it.each(["123", "false", "null", "9007199254740993", "1e20", '["opaque"]'])(
    "preserves the opaque Game ID %s in deep links and sidebar navigation search",
    async (gameId) => {
      getSession.mockResolvedValue({ data: session, error: null } as never);
      const testRouter = createTestRouter(`/performance?gameId=${encodeURIComponent(gameId)}`);

      await testRouter.load();
      expect(testRouter.state.matches.at(-1)?.search).toEqual({ gameId });
      await testRouter.navigate({ to: "/inventory", search: { gameId: testRouter.state.location.search.gameId } });
      expect(testRouter.state.matches.at(-1)?.search).toEqual({ gameId });
      expect(new URLSearchParams(testRouter.state.location.searchStr).get("gameId")).toBe(gameId);
    },
  );

  it.each(["/", "/?source=bookmark"])("keeps a signed-out visitor on the public home page at %s", async (path) => {
    getSession.mockResolvedValue({ data: null, error: null } as never);
    const testRouter = createTestRouter(path);

    await testRouter.load();

    expect(testRouter.state.location.pathname).toBe("/");
  });

  it("keeps the home page open when the session cannot be checked", async () => {
    getSession.mockResolvedValue({ data: null, error: { message: "offline" } } as never);
    const testRouter = createTestRouter("/");

    await testRouter.load();

    expect(testRouter.state.location.pathname).toBe("/");
  });

  it("sends a signed-in person from the home page to Performance", async () => {
    getSession.mockResolvedValue({ data: session, error: null } as never);
    const testRouter = createTestRouter("/");

    await testRouter.load();

    expect(testRouter.state.location.pathname).toBe("/performance");
  });

  it.each(["/inventory", "/inventory?gameId=game-1#stock", "/delete-account?token=a-token_1"])(
    "sends a signed-out visitor to sign in and preserves %s as the destination",
    async (path) => {
      getSession.mockResolvedValue({ data: null, error: null } as never);
      const testRouter = createTestRouter(path);

      await testRouter.load();

      expect(testRouter.state.location.pathname).toBe("/login");
      expect(testRouter.state.location.search).toEqual({ redirect: path });
    },
  );

  it("sends a signed-in person away from the sign-in page", async () => {
    getSession.mockResolvedValue({ data: session, error: null } as never);
    const testRouter = createTestRouter("/login");

    await testRouter.load();

    expect(testRouter.state.location.pathname).toBe("/performance");
  });
});
