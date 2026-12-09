import { createFileRoute } from "@tanstack/react-router";

import { GamesPage } from "@/pages/games";

export const Route = createFileRoute("/_authenticated/games/")({
  component: GamesPage,
});
