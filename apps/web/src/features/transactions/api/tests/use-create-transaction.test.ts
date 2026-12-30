import type { AssetTransactionDto } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCreateTransaction } from "@/features/transactions/api/use-create-transaction";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

const created: AssetTransactionDto = {
  id: "t1",
  recordKind: "ASSET",
  type: "BUY",
  gameId: "g1",
  accountId: "a1",
  assetId: "x1",
  serverId: "w1",
  customerId: null,
  quantity: 1,
  total: "10.00",
  unitPrice: "10.00",
  occurredOn: "2026-12-09T00:00",
  description: null,
  costOfSale: null,
  profit: null,
  createdAt: "2026-12-09T10:00:00.000Z",
  asset: { id: "x1", name: "Mithril Sword" },
  account: { id: "a1", name: "Main" },
  server: { id: "w1", name: "World 301" },
  customer: null,
  media: [],
};

const input = {
  type: "BUY" as const,
  gameId: "g1",
  assetId: "x1",
  quantity: 1,
  total: "10.00",
  occurredOn: "2026-12-09T00:00",
};

function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, {
    client: new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }),
    children,
  });
}

describe("useCreateTransaction", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  it("POSTs each new file as FormData after JSON create without forcing JSON content type", async () => {
    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/transactions" && init?.method === "POST") {
        return created;
      }

      if (path === "/api/transactions/t1/media" && init?.body instanceof FormData) {
        return {
          id: "m1",
          url: "/api/transactions/t1/media/m1",
          filename: "photo.jpg",
          mediaType: "image/jpeg",
          byteSize: null,
        };
      }

      throw new Error(`unexpected ${init?.method} ${path}`);
    });

    const { result } = renderHook(() => useCreateTransaction(), { wrapper });
    const file = new File(["img"], "shot.jpg", { type: "image/jpeg" });
    const saved = await result.current.mutateAsync({ input, key: "k1", add: [{ file, operationId: "op-1" }] });

    expect(saved.transaction.media).toEqual([
      {
        id: "m1",
        url: "/api/transactions/t1/media/m1",
        filename: "photo.jpg",
        mediaType: "image/jpeg",
        byteSize: null,
      },
    ]);
    expect(saved.failedUploads).toEqual([]);
    expect(saved.failedDeletes).toEqual([]);

    const jsonCall = fetcher.mock.calls.find(([, init]) => typeof init?.body === "string");
    const mediaCall = fetcher.mock.calls.find(([, init]) => init?.body instanceof FormData);

    if (!jsonCall || !mediaCall) {
      throw new Error("expected JSON create then media POST");
    }

    expect(jsonCall[0]).toBe("/api/transactions");
    expect(mediaCall[0]).toBe("/api/transactions/t1/media");
    expect(mediaCall[1]?.body).toBeInstanceOf(FormData);

    const body = mediaCall[1]?.body;

    expect(body).toBeInstanceOf(FormData);
    expect(body instanceof FormData ? body.get("file") : undefined).toBe(file);
    expect(new Headers(mediaCall[1]?.headers).get("Content-Type")).not.toBe("application/json");
    expect(fetcher.mock.calls.indexOf(jsonCall)).toBeLessThan(fetcher.mock.calls.indexOf(mediaCall));
  });

  it("does not POST files when an idempotent replay already has 5 attachments", async () => {
    const filled = {
      ...created,
      media: [
        {
          id: "m1",
          url: "/api/transactions/t1/media/m1",
          filename: "photo.jpg",
          mediaType: "image/jpeg",
          byteSize: null,
        },
        {
          id: "m2",
          url: "/api/transactions/t1/media/m2",
          filename: "photo.jpg",
          mediaType: "image/jpeg",
          byteSize: null,
        },
        {
          id: "m3",
          url: "/api/transactions/t1/media/m3",
          filename: "photo.jpg",
          mediaType: "image/jpeg",
          byteSize: null,
        },
        {
          id: "m4",
          url: "/api/transactions/t1/media/m4",
          filename: "photo.jpg",
          mediaType: "image/jpeg",
          byteSize: null,
        },
        {
          id: "m5",
          url: "/api/transactions/t1/media/m5",
          filename: "photo.jpg",
          mediaType: "image/jpeg",
          byteSize: null,
        },
      ],
    };

    fetcher.mockImplementation(async (path, init) => {
      if (path === "/api/transactions" && init?.method === "POST") {
        return filled;
      }

      throw new Error(`unexpected ${init?.method} ${path}`);
    });

    const { result } = renderHook(() => useCreateTransaction(), { wrapper });
    const saved = await result.current.mutateAsync({
      input,
      key: "k1",
      add: [{ file: new File(["img"], "extra.jpg", { type: "image/jpeg" }), operationId: "op-2" }],
    });

    expect(saved.transaction.media).toHaveLength(5);
    expect(saved.failedUploads.map(({ operationId }) => operationId)).toEqual(["op-2"]);
    expect(saved.failedDeletes).toEqual([]);
    expect(fetcher.mock.calls.some(([, init]) => init?.body instanceof FormData)).toBe(false);
  });
});
