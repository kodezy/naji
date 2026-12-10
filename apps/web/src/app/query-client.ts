import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiRequestError, shouldRetryQuery } from "@/shared/api/client";

function reportUnauthenticated(error: unknown, onUnauthenticated: () => void) {
  if (error instanceof ApiRequestError && error.status === 401) {
    onUnauthenticated();
  }
}

export function createQueryClient(onUnauthenticated: () => void): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: (error) => reportUnauthenticated(error, onUnauthenticated) }),
    mutationCache: new MutationCache({ onError: (error) => reportUnauthenticated(error, onUnauthenticated) }),
    defaultOptions: { queries: { retry: shouldRetryQuery, refetchOnWindowFocus: false } },
  });
}
