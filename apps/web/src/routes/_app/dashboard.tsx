import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/layout/page-header";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_app/dashboard")({
  validateSearch: filterSearchSchema,
  component: () => <PageHeader title="Dashboard" />,
});
