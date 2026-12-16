import { describe, expect, it, vi } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { ApiRequestError } from "@/shared/api/client";

const unauthenticated = new ApiRequestError(401, { code: "UNAUTHENTICATED", message: "Authentication required" });
const forbidden = new ApiRequestError(403, { code: "FORBIDDEN", message: "Forbidden" });

describe("createQueryClient", () => {
  it("reports a 401 from a query", async () => {
    const onUnauthenticated = vi.fn();
    const client = createQueryClient(onUnauthenticated);

    await client.fetchQuery({ queryKey: ["games"], queryFn: () => Promise.reject(unauthenticated) }).catch(() => {});

    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
  });

  it("reports a 401 from a mutation", async () => {
    const onUnauthenticated = vi.fn();
    const client = createQueryClient(onUnauthenticated);

    await client
      .getMutationCache()
      .build(client, { mutationFn: () => Promise.reject(unauthenticated) })
      .execute(undefined)
      .catch(() => {});

    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
  });

  it("ignores other failures", async () => {
    const onUnauthenticated = vi.fn();
    const client = createQueryClient(onUnauthenticated);

    await client.fetchQuery({ queryKey: ["games"], queryFn: () => Promise.reject(forbidden) }).catch(() => {});
    await client
      .fetchQuery({ queryKey: ["customers"], queryFn: () => Promise.reject(new Error("offline")) })
      .catch(() => {});

    expect(onUnauthenticated).not.toHaveBeenCalled();
  });
});
