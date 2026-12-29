import { focusManager, QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRealtime } from "@/app/layout/use-realtime";
import { REFERENCE_QUERY_KEY } from "@/features/catalog/reference/api/use-reference";
import { ApiRequestError } from "@/shared/api/client";
import { SESSION_QUERY_KEY } from "@/shared/auth/session";

class FakeEventSource {
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];

  closed = false;
  readyState = 0;
  private readonly listeners = new Map<string, (() => void)[]>();

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: () => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close() {
    this.closed = true;
  }

  emit(type: string) {
    for (const listener of this.listeners.get(type) ?? []) {
      listener();
    }
  }
}

describe("useRealtime", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
    queryClient = new QueryClient();
    queryClient.setQueryData(["transactions"], [1]);
    queryClient.setQueryData(SESSION_QUERY_KEY, { id: "u" });
    queryClient.setQueryData([...REFERENCE_QUERY_KEY, "games"], []);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    focusManager.setFocused(undefined);
  });

  function mount() {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    return renderHook(() => useRealtime(), { wrapper });
  }

  const stateOf = (key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;

  it("opens the stream and invalidates data queries but not the session or known names on a message", () => {
    mount();

    FakeEventSource.instances[0]?.emit("message");

    expect(FakeEventSource.instances[0]?.url).toBe("/api/realtime");
    expect(stateOf(["transactions"])).toBe(true);
    expect(stateOf([...REFERENCE_QUERY_KEY, "games"])).toBe(false);
    expect(stateOf(SESSION_QUERY_KEY)).toBe(false);
  });

  it("invalidates on a reconnect but not on the first open", () => {
    mount();

    const source = FakeEventSource.instances[0];

    source?.emit("open");
    expect(stateOf(["transactions"])).toBe(false);

    source?.emit("open");
    expect(stateOf(["transactions"])).toBe(true);
    expect(stateOf(SESSION_QUERY_KEY)).toBe(false);
  });

  it("opens a new stream after the browser gives up, and refreshes once it is back", () => {
    vi.useFakeTimers();
    mount();

    const first = FakeEventSource.instances[0];

    first?.emit("open");
    first?.emit("error");
    vi.advanceTimersByTime(10_000);
    expect(FakeEventSource.instances).toHaveLength(1);

    Object.assign(first ?? {}, { readyState: FakeEventSource.CLOSED });
    first?.emit("error");
    vi.advanceTimersByTime(10_000);
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(stateOf(["transactions"])).toBe(false);

    FakeEventSource.instances[1]?.emit("open");
    expect(stateOf(["transactions"])).toBe(true);
  });

  it("does not open a new stream after unmount", () => {
    vi.useFakeTimers();

    const { unmount } = mount();
    const first = FakeEventSource.instances[0];

    Object.assign(first ?? {}, { readyState: FakeEventSource.CLOSED });
    first?.emit("error");
    unmount();
    vi.advanceTimersByTime(10_000);

    expect(FakeEventSource.instances).toHaveLength(1);
  });

  describe("with a query on screen", () => {
    const load = vi.fn<() => Promise<number>>();
    let stopObserving: () => void;

    beforeEach(() => {
      vi.useFakeTimers();
      load.mockReset().mockResolvedValue(1);
      stopObserving = new QueryObserver(queryClient, {
        queryKey: ["games"],
        queryFn: load,
        initialData: 0,
        staleTime: Number.POSITIVE_INFINITY,
        retry: false,
      }).subscribe(() => undefined);
    });

    afterEach(() => stopObserving());

    const announceChange = () => FakeEventSource.instances[0]?.emit("message");

    it("refreshes at once, then groups a burst into one refresh per interval", async () => {
      mount();

      announceChange();
      expect(load).toHaveBeenCalledTimes(1);

      for (let change = 0; change < 20; change += 1) {
        await vi.advanceTimersByTimeAsync(100);
        announceChange();
      }

      expect(load).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(5_000);
      expect(load).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("lets a slow refresh finish before starting the next one", async () => {
      let finish: (value: number) => void = () => undefined;

      load.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
      mount();

      announceChange();
      announceChange();
      await vi.advanceTimersByTimeAsync(20_000);
      expect(load).toHaveBeenCalledTimes(1);

      finish(1);
      await vi.advanceTimersByTimeAsync(5_000);
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("holds changes while the tab is hidden and refreshes once when it is back", async () => {
      mount();
      focusManager.setFocused(false);

      announceChange();
      await vi.advanceTimersByTimeAsync(30_000);
      announceChange();
      expect(load).not.toHaveBeenCalled();

      focusManager.setFocused(true);
      expect(load).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(30_000);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it("waits out a rate limit, then refreshes without another change", async () => {
      load.mockRejectedValueOnce(
        new ApiRequestError(429, { code: "RATE_LIMITED", message: "Too many requests" }, 60_000),
      );
      mount();

      announceChange();
      await vi.advanceTimersByTimeAsync(30_000);
      announceChange();
      await vi.advanceTimersByTimeAsync(29_000);
      expect(load).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1_000);
      expect(load).toHaveBeenCalledTimes(2);
      expect(queryClient.getQueryState(["games"])).toMatchObject({ status: "success", data: 1 });
    });

    it("stops refreshing after unmount", async () => {
      const { unmount } = mount();

      announceChange();
      announceChange();
      unmount();
      await vi.advanceTimersByTimeAsync(30_000);

      expect(load).toHaveBeenCalledTimes(1);
    });
  });

  it("closes the stream on unmount", () => {
    const { unmount } = mount();

    unmount();

    expect(FakeEventSource.instances[0]?.closed).toBe(true);
  });
});
