import { createFileRoute } from "@tanstack/react-router";

import { InventoryPage } from "@/features/inventory/inventory-page";
import { filterSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/inventory")({
  validateSearch: filterSearchSchema,
  component: InventoryPage,
});
