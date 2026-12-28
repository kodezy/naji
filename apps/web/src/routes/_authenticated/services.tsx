import { createFileRoute } from "@tanstack/react-router";

import { ServicesPage } from "@/features/transactions/services-page";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/services")({
  validateSearch: filterSearchSchema,
  component: ServicesPage,
});
