import { focusManager, type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { REFERENCE_QUERY_KEY } from "@/features/catalog/reference/api/use-reference";
import { ApiRequestError } from "@/shared/api/client";
import { SESSION_QUERY_KEY } from "@/shared/auth/session";

const REALTIME_URL = "/api/realtime";
const UNAFFECTED_KEYS = new Set<unknown>([...SESSION_QUERY_KEY, ...REFERENCE_QUERY_KEY]);

const REOPEN_DELAY_MS = 10_000;
const REFRESH_INTERVAL_MS = 5_000;

export function useRealtime(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof EventSource === "undefined") {
      return;
    }

    const refresher = createRefresher(queryClient);
    let connected = false;
    let source: EventSource;
    let reopenTimer: ReturnType<typeof setTimeout> | undefined;

    function open() {
      source = new EventSource(REALTIME_URL);

      source.addEventListener("message", refresher.request);
      source.addEventListener("open", () => {
        if (connected) {
          refresher.request();
        }

        connected = true;
      });
      source.addEventListener("error", () => {
        if (source.readyState === EventSource.CLOSED) {
          reopenTimer = setTimeout(open, REOPEN_DELAY_MS);
        }
      });
    }

    open();

    return () => {
      clearTimeout(reopenTimer);
      source.close();
      refresher.dispose();
    };
  }, [queryClient]);
}

function createRefresher(queryClient: QueryClient) {
  let disposed = false;
  let requested = false;
  let refreshing = false;
  let waitTimer: ReturnType<typeof setTimeout> | undefined;

  function request() {
    requested = true;
    void refreshWhenReady();
  }

  async function refreshWhenReady() {
    if (!requested || refreshing || waitTimer !== undefined || !focusManager.isFocused()) {
      return;
    }

    requested = false;
    refreshing = true;
    await queryClient.invalidateQueries({ predicate: (query) => !UNAFFECTED_KEYS.has(query.queryKey[0]) });
    refreshing = false;

    if (!disposed && waitTimer === undefined) {
      wait(REFRESH_INTERVAL_MS);
    }
  }

  function wait(delayMs: number) {
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => {
      waitTimer = undefined;
      void refreshWhenReady();
    }, delayMs);
  }

  const stopWatchingFocus = focusManager.subscribe(() => void refreshWhenReady());
  const stopWatchingErrors = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") {
      return;
    }

    const { error } = event.action;

    if (error instanceof ApiRequestError && error.status === 429) {
      requested = true;
      wait(Math.max(error.retryAfterMs, REFRESH_INTERVAL_MS));
    }
  });

  return {
    request,
    dispose() {
      disposed = true;
      clearTimeout(waitTimer);
      stopWatchingFocus();
      stopWatchingErrors();
    },
  };
}
