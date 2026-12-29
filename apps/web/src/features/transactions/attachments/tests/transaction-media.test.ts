import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncTransactionMedia } from "@/features/transactions/attachments/api/transaction-media";
import { apiFetch } from "@/shared/api/client";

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
});
