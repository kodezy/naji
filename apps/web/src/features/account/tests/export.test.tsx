import { exportCookieName } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { ExportPanel } from "@/features/account/components/export-panel";
import { setLocale } from "@/shared/i18n/store";

function renderExport() {
  const client = new QueryClient();
  const tree = (open: boolean) => (
    <QueryClientProvider client={client}>
      {open && <ExportPanel email="jane@mail.com" />}
      <Toaster />
    </QueryClientProvider>
  );
  const view = render(tree(true));

  return {
    reopen: () => {
      view.rerender(tree(false));
      view.rerender(tree(true));
    },
  };
}

async function pass(milliseconds: number) {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
  await act(() => vi.advanceTimersByTimeAsync(1));
}

async function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  await pass(0);
}

function frames(): HTMLIFrameElement[] {
  return [...document.querySelectorAll("iframe")];
}

function answer(outcome: string) {
  const ticket = new URL(frames()[0]?.src ?? "").searchParams.get("ticket") ?? "";

  vi.spyOn(document, "cookie", "get").mockReturnValue(`${exportCookieName(ticket)}=${outcome}`);
}

describe("data export", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
  });

  afterEach(async () => {
    await pass(5 * 60_000);
    toast.dismiss();
    await pass(1000);
    vi.useRealTimers();
    vi.restoreAllMocks();
    setLocale("en-US");
  });

  it("starts one download in the interface language and waits for it to begin", async () => {
    setLocale("pt-BR");
    renderExport();

    await click("Exportar dados");
    await click("Preparando…");

    const [frame, ...others] = frames();
    const url = new URL(frame?.src ?? "");

    expect(others).toEqual([]);
    expect(url.pathname).toBe("/api/export");
    expect(url.searchParams.get("locale")).toBe("pt-BR");
    expect(screen.getByRole("button", { name: "Preparando…" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("status")).toHaveTextContent("O download começa sozinho");

    answer("started");
    await pass(500);

    expect(screen.getByRole("button", { name: "Exportar dados" })).toHaveAttribute("aria-disabled", "false");
    expect(frames()).toEqual([]);
  });

  it("starts one download on a double click", async () => {
    renderExport();

    const button = screen.getByRole("button", { name: "Export data" });

    fireEvent.click(button);
    fireEvent.click(button);
    await pass(0);

    expect(frames()).toHaveLength(1);
  });

  it.each([
    ["busy", "Data not exported: a download is already in progress. Try again when it finishes."],
    ["failed", "Data not exported: the file could not be prepared."],
  ])("says why when the server answers %s", async (outcome, message) => {
    renderExport();
    await click("Export data");

    answer(outcome);
    await pass(500);

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export data" })).toHaveAttribute("aria-disabled", "false");
  });

  it("fails at once when the server answers with an error page", async () => {
    renderExport();
    await click("Export data");

    fireEvent.load(frames()[0] as HTMLIFrameElement);
    await pass(0);

    expect(screen.getByText("Data not exported: the file could not be prepared.")).toBeInTheDocument();
  });

  it("gives up when the server never answers", async () => {
    renderExport();
    await click("Export data");
    await pass(3 * 60_000);

    expect(screen.getByRole("button", { name: "Export data" })).toBeInTheDocument();
    expect(frames()).toEqual([]);
  });

  it("stays busy when the dialog is closed and opened again", async () => {
    const { reopen } = renderExport();

    await click("Export data");
    act(reopen);

    expect(screen.getByRole("button", { name: "Preparing…" })).toBeInTheDocument();
  });
});
