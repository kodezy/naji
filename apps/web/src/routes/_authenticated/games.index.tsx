import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { GamesPage } from "@/features/catalog/games/pages/list";

const searchSchema = z.object({
  new: z.literal(1).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/games/")({
  validateSearch: searchSchema,
  component: GamesRoute,
});

function GamesRoute() {
  const { new: create } = Route.useSearch();

  return <GamesPage createOpen={create === 1} />;
}
