import type { Game } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { Check, Pencil, X } from "lucide-react";
import { type FormEvent, useState } from "react";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { CurrencyDialog } from "@/components/games/currency-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAssets } from "@/hooks/use-catalog";
import { useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

export function GameHeader({ game }: { game: Game }) {
  const assets = (useAssets().data ?? []).filter((asset) => asset.gameId === game.id);
  const update = useUpdateCatalogItem("games");
  const [name, setName] = useState<string>();
  const [error, setError] = useState<string>();
  const [changing, setChanging] = useState(false);
  const currency = assets.find((asset) => asset.id === game.currencyAssetId);

  async function save(event: FormEvent) {
    event.preventDefault();

    const next = name?.trim();

    if (!next) {
      return;
    }

    try {
      await update.mutateAsync({ id: game.id, body: { name: next } });
      setName(undefined);
      setError(undefined);
    } catch (failure) {
      setError(describeCatalogError(failure, "game"));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {name === undefined ? (
          <>
            <h2 className="text-lg font-semibold">{game.name}</h2>
            <Button variant="ghost" size="icon-sm" aria-label="Rename game" onClick={() => setName(game.name)}>
              <Pencil />
            </Button>
          </>
        ) : (
          <form onSubmit={save} className="flex items-center gap-1">
            <Input
              autoFocus
              aria-label="Game name"
              autoComplete="off"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && setName(undefined)}
            />
            <Button type="submit" variant="ghost" size="icon-sm" aria-label="Save name">
              <Check />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Cancel rename"
              onClick={() => setName(undefined)}
            >
              <X />
            </Button>
          </form>
        )}
        <Button asChild variant="outline" size="sm" className="ml-auto">
          <Link to="/dashboard" search={{ gameId: game.id }}>
            View dashboard
          </Link>
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>
          Currency: <span className="text-foreground">{currency?.name ?? "Not set"}</span>
        </span>
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setChanging(true)}>
          Change
        </Button>
      </div>
      <CurrencyDialog
        gameId={game.id}
        assets={assets}
        current={game.currencyAssetId}
        open={changing}
        onOpenChange={setChanging}
      />
    </div>
  );
}
