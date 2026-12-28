import { communitySummarySchema } from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";

type CommunityPeriod = { q?: string; from?: string; to?: string };

export function useCommunitySummaries({ q, from, to }: CommunityPeriod) {
  const params = searchParams({ q, from, to });

  return useQuery({
    queryKey: ["communities", "summaries", params.toString()],
    queryFn: async () => communitySummarySchema.array().parse(await apiFetch<unknown>(`/api/communities?${params}`)),
    placeholderData: keepPreviousData,
  });
}
