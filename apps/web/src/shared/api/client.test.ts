import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiRequestError, apiFetch } from "@/shared/api/client";

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects with an ApiRequestError built from the error body", async () => {
    mockFetch(409, { code: "IN_USE", message: "m" });

    const error = await apiFetch("/api/games/1").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({ status: 409, code: "IN_USE", message: "m" });
  });

  it("resolves to the parsed JSON on success", async () => {
    mockFetch(200, { id: "1" });

    await expect(apiFetch<{ id: string }>("/api/games/1")).resolves.toEqual({ id: "1" });
  });

  it("sends credentials and the JSON content type when there is a body", async () => {
    const fetchMock = mockFetch(200, {});

    await apiFetch("/api/games", { method: "POST", body: JSON.stringify({ name: "x" }) });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.credentials).toBe("include");
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  });

  it("sends the JSON content type on a bodyless DELETE", async () => {
    const fetchMock = mockFetch(200, {});

    await apiFetch("/api/games/1", { method: "DELETE" });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  });

  it("does not send a content type on GET", async () => {
    const fetchMock = mockFetch(200, {});

    await apiFetch("/api/games");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).has("Content-Type")).toBe(false);
  });

  it("keeps a content type passed by the caller", async () => {
    const fetchMock = mockFetch(200, {});

    await apiFetch("/api/games", { method: "POST", body: "x", headers: { "Content-Type": "text/plain" } });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).get("Content-Type")).toBe("text/plain");
  });

  it("does not force JSON content type when the body is FormData", async () => {
    const fetchMock = mockFetch(200, {});
    const body = new FormData();
    body.append("file", new File(["x"], "a.jpg", { type: "image/jpeg" }));

    await apiFetch("/api/transactions/t1/media", { method: "POST", body });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).has("Content-Type")).toBe(false);
  });
});
