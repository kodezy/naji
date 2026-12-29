import type { Game } from "@naji/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { GameNameEditor } from "@/features/catalog/games/components/game-name-editor";

export function GameTitle({ game }: { game: Game }) {
  const { t } = useTranslation("catalog");
  const [editing, setEditing] = useState(false);

  if (editing) {
    return <GameNameEditor game={game} inputClassName="h-8 text-lg font-semibold" onClose={() => setEditing(false)} />;
  }

  return (
    <h1 className="min-w-0">
      <button
        type="button"
        className="max-w-full truncate rounded-sm text-lg font-semibold outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t("renameNamed", { name: game.name })}
        onClick={() => setEditing(true)}
      >
        {game.name}
      </button>
    </h1>
  );
}
