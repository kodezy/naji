import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { useFilters } from "@/hooks/use-filters";
import { filterSearchSchema } from "@/shared/filters/search";

function Probe() {
  const { setQuery, setFilters } = useFilters();

  return (
    <>
      <button type="button" onClick={() => setQuery("a")}>
        search a
      </button>
      <button type="button" onClick={() => setQuery("ab")}>
        search ab
      </button>
      <button type="button" onClick={() => setFilters({ gameId: ["g1"] })}>
        filter game
      </button>
    </>
  );
}

function renderFilters(url = "/") {
  const root = createRootRoute();
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: filterSearchSchema,
    component: Probe,
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });

  render(<RouterProvider router={router} />);

  return router;
}

describe("useFilters", () => {
  it("replaces later search-text updates so Back skips partial queries", async () => {
    const router = renderFilters("/?gameId=g1");

    await userEvent.click(await screen.findByRole("button", { name: "search a" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1", q: "a" }));

    await userEvent.click(screen.getByRole("button", { name: "search ab" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1", q: "ab" }));

    router.history.back();

    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));
  });

  it("pushes filter changes so Back restores the previous view", async () => {
    const router = renderFilters();

    await userEvent.click(await screen.findByRole("button", { name: "filter game" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ gameId: "g1" }));

    router.history.back();

    await waitFor(() => expect(router.state.location.search).toEqual({}));
  });
});
