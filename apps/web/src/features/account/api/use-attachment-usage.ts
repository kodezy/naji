import { attachmentUsageSchema } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export function useAttachmentUsage() {
  return useQuery({
    queryKey: ["attachmentUsage"],
    queryFn: async () => attachmentUsageSchema.parse(await apiFetch<unknown>("/api/transactions/media-usage")),
    refetchOnMount: "always",
  });
}
