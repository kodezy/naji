import { connectionSchema } from "@naji/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

const CONNECTIONS_QUERY_KEY = ["connections"] as const;

export function useConnections() {
  return useQuery({
    queryKey: CONNECTIONS_QUERY_KEY,
    queryFn: async () => connectionSchema.array().parse(await apiFetch<unknown>("/api/connections")),
  });
}

export function useDisconnectApp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (clientId: string) =>
      apiFetch<undefined>(`/api/connections/${encodeURIComponent(clientId)}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONNECTIONS_QUERY_KEY }),
  });
}

export function useDisconnectAllApps() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiFetch<undefined>("/api/connections", { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONNECTIONS_QUERY_KEY }),
  });
}
