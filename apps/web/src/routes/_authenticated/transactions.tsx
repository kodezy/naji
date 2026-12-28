import { createFileRoute } from "@tanstack/react-router";

import { TransactionsPage } from "@/features/transactions/transactions-page";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/transactions")({
  validateSearch: filterSearchSchema,
  component: TransactionsPage,
});
