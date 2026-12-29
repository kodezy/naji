import { createFileRoute } from "@tanstack/react-router";

import { TransactionsPage } from "@/features/transactions/pages/transactions";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/transactions")({
  validateSearch: filterSearchSchema,
  component: TransactionsPage,
});
