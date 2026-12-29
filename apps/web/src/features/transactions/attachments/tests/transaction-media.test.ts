import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncTransactionMedia } from "@/features/transactions/attachments/api/transaction-media";
import { ApiRequestError, apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const fetcher = vi.mocked(apiFetch);

describe("syncTransactionMedia", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  it("keeps a photo and reports it when DELETE fails", async () => {
    fetcher.mockRejectedValue(new Error("s3 unavailable"));

    const kept = {
      id: "m1",
      url: "/api/transactions/t1/media/m1",
      filename: "photo.jpg",
      mediaType: "image/jpeg",
      byteSize: null,
    };
    const result = await syncTransactionMedia({
      transactionId: "t1",
      media: [kept],
      add: [],
      remove: ["m1"],
    });

    expect(result.media).toEqual([kept]);
    expect(result.failedDeletes).toEqual(["m1"]);
    expect(result.failedUploads).toEqual([]);
  });

  it("says why each file failed and still sends a smaller file after the storage is full", async () => {
    const uploaded = { id: "m3", url: "/m3", filename: "small.txt", mediaType: "text/plain", byteSize: 1 };
    const add = ["big.txt", "lost.txt", "small.txt"].map((name) => ({
      file: new File(["a"], name),
      operationId: name,
    }));

    fetcher
      .mockRejectedValueOnce(
        new ApiRequestError(422, { code: "STORAGE_LIMIT", message: "Full", details: { limitBytes: 2048 } }),
      )
      .mockRejectedValueOnce(new Error("s3 unavailable"))
      .mockResolvedValueOnce(uploaded);

    const result = await syncTransactionMedia({ transactionId: "t1", media: [], add, remove: [] });

    expect(result.media).toEqual([uploaded]);
    expect(result.failedUploads).toEqual([
      { ...add[0], failure: { reason: "storage", limitBytes: 2048 } },
      { ...add[1], failure: { reason: "transfer" } },
    ]);
  });
});
