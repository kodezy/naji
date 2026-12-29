import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { GamePage } from "@/features/catalog/games/pages/details";

const searchSchema = z.object({
  tab: z.enum(["accounts", "servers", "assets", "services"]).optional().catch(undefined),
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
