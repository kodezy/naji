import { type FormEvent, useState } from "react";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateCatalogItem } from "@/hooks/use-catalog-mutations";

type NewGameDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

export function NewGameDialog({ open, onOpenChange }: NewGameDialogProps) {
  const create = useCreateCatalogItem("games");
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();

  function change(next: boolean) {
    setName("");
    setError(undefined);
    onOpenChange(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    try {
      await create.mutateAsync({ name: name.trim() });
      change(false);
    } catch (failure) {
      setError(describeCatalogError(failure, "game"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>New game</DialogTitle>
            <DialogDescription>You can add its accounts, worlds, assets, and currency next.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="game-name">Name</Label>
            <Input id="game-name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => change(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || create.isPending}>
              Create game
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
