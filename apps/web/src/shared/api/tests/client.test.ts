import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiRequestError, apiFetch, shouldRetryQuery } from "@/shared/api/client";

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
    expect(error).toMatchObject({
      status: 409,
      code: "IN_USE",
      message: "This record is in use by transactions or other records, so it was kept.",
    });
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

  it("keeps an unknown code's server message", async () => {
    mockFetch(400, { code: "WEIRD_CODE", message: "from the server" });

    const error = await apiFetch("/api/games").catch((caught: unknown) => caught);

    expect(error).toMatchObject({ status: 400, code: "WEIRD_CODE", message: "from the server" });
  });

  it("maps RATE_LIMITED to the toast copy", async () => {
    mockFetch(429, { code: "RATE_LIMITED", message: "Too many requests" });

    const error = await apiFetch("/api/games").catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      message: "Too many requests. Wait a moment and try again.",
    });
  });

  it("reads how long a rate limit lasts from Retry-After", async () => {
    const response = new Response(JSON.stringify({ code: "RATE_LIMITED", message: "Too many requests" }), {
      status: 429,
      headers: { "Retry-After": "42" },
    });

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    await expect(apiFetch("/api/games")).rejects.toMatchObject({ retryAfterMs: 42_000 });
  });

  it("does not retry a 401 or a 429 and still retries a 500 once", () => {
    const unauthenticated = new ApiRequestError(401, { code: "UNAUTHENTICATED", message: "Authentication required" });
    const limited = new ApiRequestError(429, { code: "RATE_LIMITED", message: "Too many requests" });
    const server = new ApiRequestError(500, { code: "INTERNAL_ERROR", message: "Unexpected error" });

    expect(shouldRetryQuery(0, unauthenticated)).toBe(false);
    expect(shouldRetryQuery(0, limited)).toBe(false);
    expect(shouldRetryQuery(0, server)).toBe(true);
    expect(shouldRetryQuery(1, server)).toBe(false);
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
