import { useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHeader } from "@/components/layout/page-header";
import { CreateButton } from "@/components/ui/create-button";
import { GamesList } from "@/features/catalog/games/components/games-list";
import { NewGameDialog } from "@/features/catalog/games/components/new-game-dialog";

export function GamesPage({ createOpen = false }: { createOpen?: boolean }) {
  const { t } = useTranslation("layout");
  const { t: catalog } = useTranslation("catalog");
  const [creating, setCreating] = useState(createOpen);

  return (
    <>
      <PageHeader
        title={t("nav.games")}
        action={<CreateButton label={catalog("newGame")} compact onClick={() => setCreating(true)} />}
      />
      <div className="p-4 md:p-6">
        <GamesList onNew={() => setCreating(true)} />
      </div>
      <NewGameDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
