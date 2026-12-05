import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionSheet } from "@/components/transactions/transaction-sheet";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

const fetcher = vi.mocked(apiFetch);

function Harness() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open panel
      </button>
      <TransactionSheet mode="create" open={open} onOpenChange={setOpen} />
    </>
  );
}

async function openPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>,
  );

  const trigger = screen.getByRole("button", { name: "Open panel" });

  await userEvent.click(trigger);
  await screen.findByRole("dialog", { name: "New transaction" });

  return trigger;
}

describe("TransactionSheet", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) => (path === "/api/transactions/suggestion" ? null : []));
  });

  it("focuses the first empty required field on open", async () => {
    await openPanel();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveFocus());
  });

  it("keeps Tab inside the panel", async () => {
    await openPanel();

    const dialog = screen.getByRole("dialog", { name: "New transaction" });

    for (let step = 0; step < 25; step += 1) {
      await userEvent.tab();

      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const trigger = await openPanel();

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New transaction" })).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("asks before discarding a dirty form", async () => {
    await openPanel();
    await userEvent.type(screen.getByLabelText("Quantity"), "5");
    await userEvent.keyboard("{Escape}");

    expect(await screen.findByRole("alertdialog", { name: "Discard changes?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(screen.getByRole("dialog", { name: "New transaction" })).toBeInTheDocument();
    expect(screen.getByLabelText("Quantity")).toHaveValue("5");

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(await screen.findByRole("button", { name: "Discard" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New transaction" })).not.toBeInTheDocument());
  });

  it("relies on the global reduced-motion rule for movement", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles/index.css"), "utf8");

    expect(styles).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-duration:\s*0\.01ms/);
  });
});
