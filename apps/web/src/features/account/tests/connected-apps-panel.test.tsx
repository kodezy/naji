import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { ConnectedAppsPanel } from "@/features/account/components/connected-apps-panel";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const claude = { id: "c1", name: "Claude Code", level: "write", connectedAt: "2026-12-20T10:00:00.000Z" };
const gpt = { id: "c2", name: "ChatGPT", level: "read", connectedAt: "2026-12-18T10:00:00.000Z" };

function renderPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ConnectedAppsPanel />
      <Toaster />
    </QueryClientProvider>,
  );
}

function listing(connections: unknown[]) {
  fetcher.mockImplementation(async (path) => (path === "/api/connections" ? connections : undefined) as never);
}

describe("ConnectedAppsPanel", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists each app with its name, access level, and connection date", async () => {
    listing([claude, gpt]);
    renderPanel();

    expect(await screen.findByText("Claude Code")).toBeInTheDocument();
    expect(screen.getByText("Read and write")).toBeInTheDocument();
    expect(screen.getByText("Connected 12/20/2026")).toBeInTheDocument();
    expect(screen.getByText("ChatGPT")).toBeInTheDocument();
    expect(screen.getByText("Read")).toBeInTheDocument();
  });

  it("shows the connection date in the person's time zone", async () => {
    vi.stubEnv("TZ", "America/Sao_Paulo");
    listing([{ ...claude, connectedAt: "2026-12-21T01:00:00.000Z" }]);
    renderPanel();

    expect(await screen.findByText("Connected 12/20/2026")).toBeInTheDocument();
  });

  it("shows the address to add Naji and copies it", async () => {
    listing([]);
    renderPanel();

    const address = `${window.location.origin}/api/mcp`;

    expect(screen.getByText("Paste this address into your AI app to connect it.")).toBeInTheDocument();
    expect(screen.getByLabelText("Naji MCP address")).toHaveValue(address);
    expect(screen.getByLabelText("Naji MCP address")).toHaveAttribute("readonly");

    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await userEvent.click(screen.getByRole("button", { name: "Copy" }));

    expect(writeText).toHaveBeenCalledWith(address);
    expect(await screen.findByText("Address copied")).toBeInTheDocument();
  });

  it("shows skeleton rows while loading and no empty state yet", () => {
    fetcher.mockReturnValue(new Promise(() => undefined));
    renderPanel();

    expect(screen.queryByText("No connected apps")).not.toBeInTheDocument();
    expect(document.querySelectorAll(".skeleton-shimmer, [data-slot='skeleton']").length).toBeGreaterThan(0);
  });

  it("shows the empty frame when there are none", async () => {
    listing([]);
    renderPanel();

    expect(await screen.findByText("No connected apps")).toBeInTheDocument();
    expect(screen.getByText("Apps you approve will appear here.")).toBeInTheDocument();
  });

  it("shows the error frame and loads again on Try again", async () => {
    fetcher.mockRejectedValueOnce(new Error("offline"));
    renderPanel();

    expect(await screen.findByText("Could not load connections")).toBeInTheDocument();

    listing([claude]);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Claude Code")).toBeInTheDocument();
  });

  it("asks before disconnecting and keeps the app when cancelled", async () => {
    listing([claude]);
    renderPanel();

    await userEvent.click(await screen.findByRole("button", { name: "Disconnect Claude Code" }));

    const dialog = await screen.findByRole("alertdialog");

    expect(within(dialog).getByText("Disconnect Claude Code?")).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(fetcher).not.toHaveBeenCalledWith("/api/connections/c1", expect.anything());
    expect(screen.getByText("Claude Code")).toBeInTheDocument();
  });

  it("disconnects after confirmation, toasts, and refreshes the list", async () => {
    listing([claude]);
    renderPanel();

    await userEvent.click(await screen.findByRole("button", { name: "Disconnect Claude Code" }));
    listing([]);
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Disconnect" }));

    expect(fetcher).toHaveBeenCalledWith("/api/connections/c1", { method: "DELETE" });
    expect(await screen.findByText("Claude Code disconnected")).toBeInTheDocument();
    expect(await screen.findByText("No connected apps")).toBeInTheDocument();
  });

  it("toasts the reason and keeps the row when disconnecting fails", async () => {
    listing([claude]);
    renderPanel();

    await userEvent.click(await screen.findByRole("button", { name: "Disconnect Claude Code" }));
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/connections") {
        return [claude] as never;
      }

      throw new ApiRequestError(404, { code: "NOT_FOUND", message: "Resource not found" });
    });
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Disconnect" }));

    expect(await screen.findByText("Claude Code not disconnected: That record was not found.")).toBeInTheDocument();
    expect(screen.getByText("Claude Code")).toBeInTheDocument();
  });

  it("reads in Portuguese", async () => {
    setLocale("pt-BR");
    listing([claude]);
    renderPanel();

    expect(await screen.findByText("Leitura e escrita")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desconectar Claude Code" })).toBeInTheDocument();
    expect(screen.getByText("Conectado em 20/12/2026")).toBeInTheDocument();
  });
});
