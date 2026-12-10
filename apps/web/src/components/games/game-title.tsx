import type { Game } from "@naji/schemas";
import { type FormEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { Input } from "@/components/ui/input";
import { useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

export function GameTitle({ game }: { game: Game }) {
  const { t } = useTranslation("catalog");
  const update = useUpdateCatalogItem("games");
  const [name, setName] = useState<string>();
  const [error, setError] = useState<string>();
  const cancelled = useRef(false);

  async function save(event: FormEvent) {
    event.preventDefault();

    if (cancelled.current || update.isPending) {
      return;
    }

    const next = name?.trim();

    if (!next || next === game.name) {
      setName(undefined);
      setError(undefined);
      return;
    }

    try {
      await update.mutateAsync({ id: game.id, body: { name: next } });
      setName(undefined);
      setError(undefined);
    } catch (failure) {
      setError(describeCatalogError(failure));
    }
  }

  if (name === undefined) {
    return (
      <div className="min-w-0">
        <h1 className="min-w-0">
          <button
            type="button"
            className="max-w-full truncate rounded-sm text-lg font-semibold outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t("renameNamed", { name: game.name })}
            onClick={() => {
              cancelled.current = false;
              setName(game.name);
            }}
          >
            {game.name}
          </button>
        </h1>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={save} className="min-w-0 flex-1">
      <Input
        autoFocus
        aria-label={t("gameName")}
        autoComplete="off"
        className="h-8 text-lg font-semibold"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={(event) => event.currentTarget.form?.requestSubmit()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            cancelled.current = true;
            setName(undefined);
            setError(undefined);
          }
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
