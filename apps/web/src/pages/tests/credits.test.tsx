import { REFERENCE_SOURCES } from "@naji/schemas";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { routeTree } from "@/app/routeTree.gen";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/auth/client", () => ({
  authClient: { getSession: vi.fn(async () => ({ data: null, error: null })) },
}));

afterEach(() => vi.unstubAllGlobals());

describe("CreditsPage", () => {
  it("lists every source to a visitor, in both languages, without calling the API", async () => {
    const request = vi.fn();
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: ["/credits"] }),
    });

    vi.stubGlobal("fetch", request);
    await router.load();
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole("heading", { level: 1, name: "Credits" })).toBeInTheDocument();
    expect(screen.getByText(/^Naji is not affiliated with/)).toBeInTheDocument();

    for (const { name, url } of Object.values(REFERENCE_SOURCES)) {
      expect(screen.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("href", url);
    }

    act(() => setLocale("pt-BR"));

    expect(screen.getByRole("heading", { level: 1, name: "Créditos" })).toBeInTheDocument();
    expect(screen.getByText(/^O Naji não é afiliado/)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });
});
