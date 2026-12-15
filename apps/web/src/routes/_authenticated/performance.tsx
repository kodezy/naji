import { createFileRoute } from "@tanstack/react-router";

import { PerformancePage } from "@/pages/performance";
import { performanceSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/performance")({
  validateSearch: performanceSearchSchema,
  component: PerformancePage,
});
