import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { SettingsPage } from "@/pages/settings";

const searchSchema = z.object({ tab: z.enum(["categories", "password"]).optional().catch(undefined) });

export const Route = createFileRoute("/_app/settings")({
  validateSearch: searchSchema,
  component: SettingsRoute,
});

function SettingsRoute() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <SettingsPage
      tab={tab ?? "categories"}
      onTabChange={(next) => navigate({ search: { tab: next }, replace: true })}
    />
  );
}
