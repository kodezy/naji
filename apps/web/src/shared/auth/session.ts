import { queryOptions } from "@tanstack/react-query";

import { authClient } from "@/shared/auth/client";

const SESSION_STALE_TIME_MS = 5 * 60_000;

export const SESSION_QUERY_KEY = ["session"] as const;

export const sessionQueryOptions = queryOptions({
  queryKey: SESSION_QUERY_KEY,
  staleTime: SESSION_STALE_TIME_MS,
  queryFn: async () => {
    const { data, error } = await authClient.getSession();

    if (error) {
      throw new Error(error.message ?? "Could not load the session");
    }

    return data ?? null;
  },
});

export const hasPasswordQueryOptions = queryOptions({
  queryKey: [...SESSION_QUERY_KEY, "has-password"],
  queryFn: async () => {
    const { data, error } = await authClient.listAccounts();

    if (error) {
      throw new Error(error.message ?? "Could not load the sign-in methods");
    }

    return data.some(({ providerId }) => providerId === "credential");
  },
});
