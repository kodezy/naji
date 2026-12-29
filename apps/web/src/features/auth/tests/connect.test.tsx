import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConnectPage } from "../pages/connect";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/shared/auth/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/auth/client", () => ({
  authClient: { oauth2: { publicClient: vi.fn(), consent: vi.fn() } },
}));

const publicClient = vi.mocked(authClient.oauth2.publicClient);
const consent = vi.mocked(authClient.oauth2.consent);

function search(scope: string, overrides: Record<string, string> = {}) {
  return `?${new URLSearchParams({
    client_id: "c1",
    redirect_uri: "https://claude.ai/api/mcp/auth_callback",
    scope,
    exp: String(Math.floor(Date.now() / 1000) + 600),
    sig: "abc",
    ...overrides,
  })}`;
}

function renderPage(scope = "mcp:read mcp:write mcp:delete offline_access", overrides: Record<string, string> = {}) {
  const handlers = { onNavigate: vi.fn(), onNotYou: vi.fn(), onOpenNaji: vi.fn() };

  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConnectPage search={search(scope, overrides)} email="ana@example.com" {...handlers} />
      <Toaster />
    </QueryClientProvider>,
  );

  return handlers;
}

describe("ConnectPage", () => {
  beforeEach(() => {
    publicClient.mockReset();
    consent.mockReset();
    publicClient.mockResolvedValue({ data: { client_name: "Claude" }, error: null } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
    setLocale("en-US");
  });

  it("shows a skeleton and no options until the app is known", async () => {
    publicClient.mockReturnValue(new Promise(() => undefined));
    renderPage();

    expect(screen.getByRole("status", { name: "Loading the app" })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("keeps the brand mark from leaving a pending request", async () => {
    renderPage();

    await screen.findByRole("radiogroup");

    expect(screen.queryByRole("link", { name: "Naji" })).toBeNull();
  });

  it("names the app, the host the approval returns to, and the account", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Connect Claude to Naji" })).toBeInTheDocument();
    expect(screen.getByText("Approval returns to claude.ai")).toBeInTheDocument();
    expect(screen.getByText(/ana@example.com/)).toBeInTheDocument();
    expect(publicClient).toHaveBeenCalledWith({ query: { client_id: "c1" } });
  });

  it("offers all three levels, selects Read and write, and never preselects Full access", async () => {
    renderPage();

    expect(await screen.findByRole("radiogroup", { name: "Access to give Claude" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "Read and write" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Full access" })).not.toBeChecked();
  });

  it("warns that deleting recalculates stock and profit only while Full access is selected", async () => {
    renderPage();

    const full = await screen.findByRole("radio", { name: "Full access" });
    const warning = "Deleting transactions recalculates stock and profit.";

    expect(screen.queryByText(warning)).not.toBeInTheDocument();

    await userEvent.click(full);

    expect(screen.getByText(warning)).toBeInTheDocument();
    expect(full).toHaveAccessibleDescription(`Also deletes ${warning}`);

    await userEvent.click(screen.getByRole("radio", { name: "Read" }));

    expect(screen.queryByText(warning)).not.toBeInTheDocument();
  });

  it("starts with the focus on the selected option", async () => {
    renderPage();

    await screen.findByRole("radiogroup");

    expect(screen.getByRole("radio", { name: "Read and write" })).toHaveFocus();
  });

  it("offers only Read to an app that asked for mcp:read", async () => {
    renderPage("mcp:read");

    await screen.findByRole("radiogroup");

    expect(screen.getAllByRole("radio")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Read" })).toBeChecked();
  });

  it("allows the chosen level and follows the redirect", async () => {
    consent.mockResolvedValue({ data: { redirect: true, url: "https://claude.ai/cb?code=1" }, error: null } as never);

    const { onNavigate } = renderPage();

    await userEvent.click(await screen.findByRole("radio", { name: "Full access" }));
    await userEvent.click(screen.getByRole("button", { name: "Allow access" }));

    expect(consent).toHaveBeenCalledWith({ accept: true, scope: "mcp:read mcp:write mcp:delete offline_access" });
    expect(onNavigate).toHaveBeenCalledWith("https://claude.ai/cb?code=1");
    expect(await screen.findByRole("heading", { name: "Returning to Claude…" })).toBeInTheDocument();
  });

  it("sends the default level when nothing is changed", async () => {
    consent.mockResolvedValue({ data: { redirect: true, url: "https://claude.ai/cb" }, error: null } as never);
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Allow access" }));

    expect(consent).toHaveBeenCalledWith({ accept: true, scope: "mcp:read mcp:write offline_access" });
  });

  it("never submits twice while the first request is pending", async () => {
    consent.mockReturnValue(new Promise(() => undefined));
    renderPage();

    const allow = await screen.findByRole("button", { name: "Allow access" });

    await userEvent.click(allow);
    await userEvent.click(allow);

    expect(consent).toHaveBeenCalledTimes(1);
    expect(allow).toBeDisabled();
  });

  it("denies on Cancel and says access was not granted, then shows how to close after 3 seconds", async () => {
    consent.mockResolvedValue({
      data: { redirect: true, url: "https://claude.ai/cb?error=access_denied" },
      error: null,
    } as never);

    const { onNavigate } = renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(consent).toHaveBeenCalledWith({ accept: false });
    expect(onNavigate).toHaveBeenCalledWith("https://claude.ai/cb?error=access_denied");
    expect(await screen.findByRole("heading", { name: "Access was not granted." })).toBeInTheDocument();
    expect(screen.queryByText("You can close this window.")).not.toBeInTheDocument();

    await waitFor(() => expect(screen.getByText("You can close this window.")).toBeInTheDocument(), { timeout: 4000 });
  });

  it("toasts a failed submit and keeps the form as it was", async () => {
    consent.mockResolvedValue({ data: null, error: { status: 500, message: "Server down" } } as never);
    renderPage();

    await userEvent.click(await screen.findByRole("radio", { name: "Read" }));
    await userEvent.click(screen.getByRole("button", { name: "Allow access" }));

    expect(await screen.findByText("Access not granted: Server down")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Read" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Allow access" })).toBeEnabled();
  });

  it.each([
    [
      "a known server error",
      { data: null, error: { status: 500, code: "INTERNAL_SERVER_ERROR", message: "Server down" } },
      "Acesso não concedido: Algo deu errado. Tente de novo.",
    ],
    ["an answer without an address", { data: {}, error: null }, "Acesso não concedido: Tente de novo."],
  ])("explains %s in the selected language", async (_, response, message) => {
    setLocale("pt-BR");
    consent.mockResolvedValue(response as never);
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Permitir acesso" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("shows the expired frame when the server refuses a tampered or expired request", async () => {
    consent.mockResolvedValue({ data: null, error: { status: 400, message: "invalid_signature" } } as never);

    const { onOpenNaji } = renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Allow access" }));

    expect(await screen.findByText("This connection request expired")).toBeInTheDocument();
    expect(screen.getByText("Go back to Claude and start the connection again.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Open Naji" }));

    expect(onOpenNaji).toHaveBeenCalled();
  });

  it("shows the expired frame without calling anything when the request already expired", async () => {
    renderPage("mcp:read", { exp: String(Math.floor(Date.now() / 1000) - 5) });

    expect(await screen.findByText("This connection request expired")).toBeInTheDocument();
    expect(publicClient).not.toHaveBeenCalled();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("shows the expired frame when the app cannot be found", async () => {
    publicClient.mockResolvedValue({ data: null, error: { status: 404, message: "client not found" } } as never);
    renderPage();

    expect(await screen.findByText("This connection request expired")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("signs out through Not you?", async () => {
    const { onNotYou } = renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Not you?" }));

    expect(onNotYou).toHaveBeenCalled();
  });

  it("moves between the options with the arrow keys", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("radio", { name: "Read and write" }));
    await userEvent.keyboard("{ArrowDown}");

    expect(screen.getByRole("radio", { name: "Full access" })).toBeChecked();
  });

  it("reads in Portuguese", async () => {
    await act(async () => setLocale("pt-BR"));
    renderPage();

    expect(await screen.findByRole("heading", { name: "Conectar Claude ao Naji" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Leitura e escrita" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Permitir acesso" })).toBeInTheDocument();
  });
});
