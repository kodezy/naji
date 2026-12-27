import type { ExportDto } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExportNotice } from "@/components/account/export-notice";
import { ExportPanel } from "@/components/account/export-panel";
import { Toaster } from "@/components/ui/sonner";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { setLocale } from "@/shared/i18n/store";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const pending: ExportDto = {
  id: "e1",
  status: "PENDING",
  requestedAt: "2026-12-26T12:00:00.000Z",
  expiresAt: null,
  byteSize: null,
  missingAttachments: 0,
};
const ready: ExportDto = {
  ...pending,
  status: "READY",
  expiresAt: "2027-01-02T12:00:00.000Z",
  byteSize: 3 * 1024 * 1024,
};
const failed: ExportDto = { ...pending, status: "FAILED" };

let server: ExportDto | null = null;
let client: QueryClient;

function renderExport() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <ExportNotice />
      <ExportPanel />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function serverBecomes(next: ExportDto | null) {
  server = next;
  await act(() => client.invalidateQueries());
}

describe("data export", () => {
  beforeEach(() => {
    server = null;
    fetcher.mockReset();
    fetcher.mockImplementation(async (_path, init) => {
      if (init?.method === "POST") {
        server = pending;
      }

      return server as never;
    });
  });

  afterEach(() => {
    toast.dismiss();
    setLocale("en-US");
  });

  it("requests an export in the interface language and shows it in preparation", async () => {
    setLocale("pt-BR");
    renderExport();

    await userEvent.click(await screen.findByRole("button", { name: "Exportar dados" }));

    expect(await screen.findByText(/Preparando seus dados/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith("/api/export", {
      method: "POST",
      body: JSON.stringify({ locale: "pt-BR" }),
    });
    await waitFor(() => expect(screen.getByText(/Preparando/).closest("[role=status]")).toHaveFocus());
  });

  it("offers the file with its size and last day when it is ready", async () => {
    server = ready;
    renderExport();

    const link = await screen.findByRole("link", { name: "Download" });

    expect(link).toHaveAttribute("href", "/api/export/file");
    expect(link).toHaveAttribute("download");
    expect(screen.getByText("3 MB")).toBeInTheDocument();
    expect(screen.getByText("Available until 01/02/2027")).toBeInTheDocument();
    expect(screen.queryByText(/not found/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Generate again" }));

    expect(await screen.findByText(/Preparing your data/)).toBeInTheDocument();
  });

  it.each([
    [1, "1 attachment was not found. The list is in the file."],
    [3, "3 attachments were not found. The list is in the file."],
  ])("says that %i attachments are missing", async (missingAttachments, message) => {
    server = { ...ready, missingAttachments };
    renderExport();

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("offers to try again after a failure", async () => {
    server = failed;
    renderExport();

    expect(await screen.findByText("Could not prepare your data.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText(/Preparing your data/)).toBeInTheDocument();
  });

  it("keeps the action and says why when the request is refused", async () => {
    renderExport();

    const action = await screen.findByRole("button", { name: "Export data" });

    fetcher.mockRejectedValueOnce(new ApiRequestError(500, { code: "INTERNAL_ERROR", message: "Unexpected error" }));
    await userEvent.click(action);

    expect(await screen.findByText(/^Data not exported:/)).toBeInTheDocument();
    expect(action).toBeEnabled();
  });

  it("shows a load failure with a way to retry", async () => {
    fetcher.mockRejectedValueOnce(new Error("offline"));
    renderExport();

    expect(await screen.findByText("Could not load the export")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("button", { name: "Export data" })).toBeInTheDocument();
  });

  it("announces a finished export once, with the download", async () => {
    server = pending;
    renderExport();
    await screen.findByText(/Preparing your data/);

    await serverBecomes(ready);
    await serverBecomes({ ...ready });

    expect(await screen.findAllByText("Your data is ready")).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Download" })).toHaveLength(2);
  });

  it("announces a failed export", async () => {
    server = pending;
    renderExport();
    await screen.findByText(/Preparing your data/);
    await serverBecomes(failed);

    await waitFor(() => expect(screen.getAllByText("Could not prepare your data.")).toHaveLength(2));
  });

  it("announces nothing when the page opens on a finished export", async () => {
    server = ready;
    renderExport();
    await screen.findByText("Ready to download");
    await serverBecomes({ ...ready });

    expect(screen.queryByText("Your data is ready")).not.toBeInTheDocument();
  });
});
