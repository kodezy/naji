import { createFileRoute } from "@tanstack/react-router";

import { DashboardPage } from "@/pages/dashboard";
import { dashboardSearchSchema } from "@/shared/filters/search";

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: dashboardSearchSchema,
  component: DashboardPage,
});
