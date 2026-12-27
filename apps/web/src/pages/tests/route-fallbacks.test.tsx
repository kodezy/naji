import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithLocale } from "../../../test/render";
import { router } from "@/app/router";
import { authClient } from "@/shared/auth/client";

vi.mock("@/shared/auth/client", () => ({
  authClient: { getSession: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);

function renderPath(path: string) {
  const testRouter = createRouter({
    ...router.options,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  renderWithLocale(<RouterProvider router={testRouter} />, "pt-BR");
}

describe("route fallbacks", () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it("shows an unknown address in the selected language", async () => {
    renderPath("/nowhere");

    expect(await screen.findByText("Página não encontrada")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para a página inicial" })).toHaveAttribute("href", "/");
  });

  it("shows a failed load in the selected language and recovers on retry", async () => {
    getSession.mockResolvedValueOnce({ data: null, error: { message: "offline" } } as never);
    getSession.mockResolvedValue({ data: null, error: null } as never);
    renderPath("/login");

    expect(await screen.findByText("Não foi possível carregar esta página")).toBeInTheDocument();
    expect(screen.queryByText("offline")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Entrar" })).toBeInTheDocument();
  });
});
