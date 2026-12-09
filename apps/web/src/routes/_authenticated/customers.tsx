import { createFileRoute } from "@tanstack/react-router";

import { CustomersPage } from "@/pages/customers";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/customers")({
  validateSearch: filterSearchSchema,
  component: CustomersPage,
});
