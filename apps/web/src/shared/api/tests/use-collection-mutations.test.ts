import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/shared/api/client";
import { useCreateCollectionItem, useUpdateCollectionItem } from "@/shared/api/use-collection-mutations";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });

  return createElement(QueryClientProvider, { client }, children);
}

describe("collection mutations", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  it("returns the created item parsed with its schema", async () => {
    fetcher.mockResolvedValue({ id: "g1", name: "RuneScape", referenceId: null });

    const { result } = renderHook(() => useCreateCollectionItem("games"), { wrapper });
    const game = await result.current.mutateAsync({ name: "RuneScape" });

    expect(game).toEqual({ id: "g1", name: "RuneScape", referenceId: null });
    expect(fetcher).toHaveBeenCalledWith("/api/games", { method: "POST", body: JSON.stringify({ name: "RuneScape" }) });
  });

  it("rejects a created item that does not match its schema", async () => {
    fetcher.mockResolvedValue({ id: "g1" });

    const { result } = renderHook(() => useCreateCollectionItem("games"), { wrapper });

    await expect(result.current.mutateAsync({ name: "RuneScape" })).rejects.toThrow();
  });

  it("rejects an updated item that does not match its schema", async () => {
    fetcher.mockResolvedValue({});

    const { result } = renderHook(() => useUpdateCollectionItem("accounts"), { wrapper });

    result.current.mutate({ id: "a1", body: { name: "Main" } });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
