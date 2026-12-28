import { createFileRoute } from "@tanstack/react-router";

import { CommunitiesPage } from "@/features/communities/communities-page";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/communities")({
  validateSearch: filterSearchSchema,
  component: CommunitiesPage,
});
