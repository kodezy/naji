import { createFileRoute } from "@tanstack/react-router";

import { CustomersPage } from "@/features/customers/customers-page";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/customers")({
  validateSearch: filterSearchSchema,
  component: CustomersPage,
});
