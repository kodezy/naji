import { createFileRoute } from "@tanstack/react-router";

import { ServicesPage } from "@/pages/services";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/services")({
  validateSearch: filterSearchSchema,
  component: ServicesPage,
});
