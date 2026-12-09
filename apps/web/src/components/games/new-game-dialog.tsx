import { gameSchema } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";

import { describeCatalogError, isDuplicateName } from "@/components/catalog/catalog-error";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { useCreateCatalogItem } from "@/hooks/use-catalog-mutations";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type NewGameDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

export function NewGameDialog({ open, onOpenChange }: NewGameDialogProps) {
  const create = useCreateCatalogItem("games");
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const canSubmit = Boolean(name.trim());

  function change(next: boolean) {
    setName("");
    setError(undefined);
    onOpenChange(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    try {
      const game = gameSchema.parse(await create.mutateAsync({ name: name.trim() }));

      change(false);
      notifySuccess("Game created");
      await navigate({ to: "/games/$gameId", params: { gameId: game.id }, search: { tab: undefined } });
    } catch (failure) {
      if (isDuplicateName(failure)) {
        setError(describeCatalogError(failure, "game"));
      } else {
        notifyError(describeCatalogError(failure, "game"));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      dirty={Boolean(name.trim())}
      title="New game"
      description="Item, Character, and Currency categories are added with the game. Accounts and worlds can wait."
      onOpenChange={change}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <FormDialogBody>
          <Field label="Name" htmlFor="game-name" error={error}>
            <FieldControl>
              <Input id="game-name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
            </FieldControl>
          </Field>
        </FormDialogBody>
        <FormDialogFooter submitting={create.isPending} submitDisabled={!canSubmit} submitLabel="Create game" />
      </form>
    </FormDialog>
  );
}
