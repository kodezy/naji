import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { GamePage } from "@/pages/game";

const searchSchema = z.object({
  tab: z.enum(["accounts", "servers", "categories", "assets"]).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/games/$gameId")({
  validateSearch: searchSchema,
  component: GameRoute,
});

function GameRoute() {
  const { gameId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <GamePage
      gameId={gameId}
      tab={tab ?? "accounts"}
      onTabChange={(next) => navigate({ search: { tab: next }, replace: true, resetScroll: false })}
    />
  );
}
