import { QueryClient } from "@tanstack/react-query";

import { shouldRetryQuery } from "@/shared/api/client";

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetryQuery, refetchOnWindowFocus: false } },
});
