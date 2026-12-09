import { Plus } from "lucide-react";
import { useState } from "react";

import { GamesList } from "@/components/games/games-list";
import { NewGameDialog } from "@/components/games/new-game-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

export function GamesPage({ createOpen = false }: { createOpen?: boolean }) {
  const [creating, setCreating] = useState(createOpen);

  return (
    <>
      <PageHeader
        title="Games"
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus />
            New game
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <GamesList onNew={() => setCreating(true)} />
      </div>
      <NewGameDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
