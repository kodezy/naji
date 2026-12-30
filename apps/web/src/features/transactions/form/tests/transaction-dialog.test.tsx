import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionDialog } from "@/features/transactions/form/components/transaction-dialog";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

const fetcher = vi.mocked(apiFetch);
const games = [
  { id: "g1", name: "RuneScape", referenceId: null },
  { id: "g2", name: "Ragnarok", referenceId: null },
];

function catalogReply(path: string) {
  if (path === "/api/transactions/suggestion") {
    return null;
  }

  if (path === "/api/games") {
    return [{ id: "g1", name: "RuneScape", referenceId: null }];
  }

  return [];
}

function Harness({ contextGameId, initialKind }: { contextGameId?: string; initialKind?: "ASSET" | "SERVICE" }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open panel
      </button>
      <TransactionDialog
        mode="create"
        initialKind={initialKind}
        contextGameId={contextGameId}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

async function openPanel(contextGameId?: string, initialKind?: "ASSET" | "SERVICE") {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness contextGameId={contextGameId} initialKind={initialKind} />
    </QueryClientProvider>,
  );

  const trigger = screen.getByRole("button", { name: "Open panel" });

  await userEvent.click(trigger);
  await screen.findByRole("dialog", { name: "New transaction" });

  return trigger;
}

describe("TransactionDialog", () => {
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(async (path) => catalogReply(path));
  });

  it("focuses the first empty required field on open", async () => {
    await openPanel();

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Asset" })).toHaveFocus());
  });

  it("starts with a valid contextual game without waiting for the last-used game", async () => {
    fetcher.mockImplementation(async (path) => (path === "/api/games" ? games : catalogReply(path)));

    await openPanel("g2");

    expect(await screen.findByRole("combobox", { name: "Game" })).toHaveTextContent("Ragnarok");
    expect(fetcher.mock.calls.map(([path]) => path)).not.toContain("/api/transactions/suggestion");
  });

  it("waits for the suggested game when the contextual game is unavailable", async () => {
    const reply = Promise.withResolvers<unknown>();
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/games") {
        return games;
      }

      return path === "/api/transactions/suggestion" ? reply.promise : [];
    });

    await openPanel("unknown");
    await waitFor(() => expect(fetcher.mock.calls.map(([path]) => path)).toContain("/api/transactions/suggestion"));
    expect(screen.queryByRole("combobox", { name: "Game" })).not.toBeInTheDocument();
    reply.resolve({ gameId: "g1", accountId: null, serverId: null });

    expect(await screen.findByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape");
  });

  it("opens an editable form after a failed suggestion", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/transactions/suggestion") {
        throw new Error("Suggestion unavailable");
      }

      return path === "/api/games" ? games : [];
    });

    await openPanel();

    const game = await screen.findByRole("combobox", { name: "Game" });
    expect(game).toHaveTextContent("Choose a game");
    expect(game).toHaveFocus();
  });

  it("preserves an explicit game and quantity when scope changes and a suggestion arrives", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const reply = Promise.withResolvers<unknown>();
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/games") {
        return games;
      }

      return path === "/api/transactions/suggestion" ? reply.promise : [];
    });

    function view(contextGameId?: string) {
      return (
        <QueryClientProvider client={queryClient}>
          <Harness contextGameId={contextGameId} />
        </QueryClientProvider>
      );
    }

    const panel = render(view("g1"));
    await userEvent.click(screen.getByRole("button", { name: "Open panel" }));
    const game = await screen.findByRole("combobox", { name: "Game" });

    await userEvent.click(game);
    await userEvent.click(await screen.findByRole("option", { name: "Ragnarok" }));
    await userEvent.clear(screen.getByLabelText("Quantity"));
    await userEvent.type(screen.getByLabelText("Quantity"), "7");

    panel.rerender(view());
    await waitFor(() => expect(fetcher.mock.calls.map(([path]) => path)).toContain("/api/transactions/suggestion"));
    await act(async () => reply.resolve({ gameId: "g1", accountId: null, serverId: null }));

    expect(game).toHaveTextContent("Ragnarok");
    expect(screen.getByLabelText("Quantity")).toHaveValue("7");
  });

  it("links to create a game when there are none", async () => {
    fetcher.mockImplementation(async (path) => (path === "/api/transactions/suggestion" ? null : []));

    await openPanel();

    expect(await screen.findByRole("link", { name: "Create your first game" })).toHaveAttribute("href", "/games");
    expect(screen.queryByRole("combobox", { name: "Game" })).not.toBeInTheDocument();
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
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes a pristine panel on Escape without asking to discard", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/transactions/suggestion") {
        return null;
      }

      if (path === "/api/games") {
        return [{ id: "g1", name: "RuneScape", referenceId: null }];
      }

      return [];
    });

    await openPanel();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New transaction" })).not.toBeInTheDocument());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("stays clean after the only game is filled in and fields are visited", async () => {
    fetcher.mockImplementation(async (path) => {
      if (path === "/api/games") {
        return [{ id: "g1", name: "RuneScape", referenceId: null }];
      }

      if (path === "/api/assets") {
        return [{ id: "gold", gameId: "g1", categoryId: "c1", name: "Gold", referenceId: null }];
      }

      return path === "/api/transactions/suggestion" ? null : [];
    });

    await openPanel();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    expect(screen.getByRole("combobox", { name: "Asset" })).toHaveTextContent("Search or create an asset");
    await userEvent.click(screen.getByLabelText("Total"));
    await userEvent.click(screen.getByLabelText("Note"));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New transaction" })).not.toBeInTheDocument());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("asks before discarding a dirty form", async () => {
    await openPanel();
    await screen.findByLabelText("Quantity");
    await userEvent.clear(screen.getByLabelText("Quantity"));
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

  it("asks before discarding when only attachments changed", async () => {
    await openPanel();
    await screen.findByLabelText("Choose files");

    await userEvent.upload(
      screen.getByLabelText("Choose files"),
      new File(["img"], "shot.jpg", { type: "image/jpeg" }),
    );
    await userEvent.keyboard("{Escape}");

    expect(await screen.findByRole("alertdialog", { name: "Discard changes?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.getByRole("button", { name: "Preview shot.jpg" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(await screen.findByRole("button", { name: "Discard" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New transaction" })).not.toBeInTheDocument());
  });

  it("treats restoring quantity to 1 as pristine", async () => {
    await openPanel();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Game" })).toHaveTextContent("RuneScape"));
    await userEvent.clear(screen.getByLabelText("Quantity"));
    await userEvent.type(screen.getByLabelText("Quantity"), "5");
    await userEvent.clear(screen.getByLabelText("Quantity"));
    await userEvent.type(screen.getByLabelText("Quantity"), "1");
    expect(screen.getByLabelText("Quantity")).toHaveValue("1");
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New transaction" })).not.toBeInTheDocument());
  });

  it("relies on the global reduced-motion rule for movement", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles/index.css"), "utf8");

    expect(styles).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-duration:\s*0\.01ms/);
  });

  it("covers service edits in the discard prompt and starts each new dialog in Asset mode", async () => {
    await openPanel("g1");

    await userEvent.click(screen.getByRole("radio", { name: "Service" }));
    await userEvent.type(await screen.findByLabelText("Price"), "80,00");
    await userEvent.keyboard("{Escape}");

    expect(await screen.findByRole("alertdialog", { name: "Discard changes?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Open panel" }));

    expect(await screen.findByRole("radio", { name: "Asset" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Service" }));

    expect(screen.getByLabelText("Price")).toHaveValue("");
  });

  it("opens in Service mode when asked and still closes at once while clean", async () => {
    await openPanel("g1", "SERVICE");

    expect(await screen.findByRole("radio", { name: "Service" })).toBeChecked();

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
