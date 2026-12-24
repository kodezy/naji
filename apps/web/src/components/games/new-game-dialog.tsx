import { NAME_MAX_LENGTH } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { useCreateCatalogItem } from "@/hooks/use-catalog-mutations";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type NewGameDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

export function NewGameDialog({ open, onOpenChange }: NewGameDialogProps) {
  const { t } = useTranslation("catalog");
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
      const game = await create.mutateAsync({ name: name.trim() });

      change(false);
      notifySuccess(t("gameCreated"));
      await navigate({ to: "/games/$gameId", params: { gameId: game.id }, search: { tab: undefined } });
    } catch (failure) {
      if (isDuplicateName(failure)) {
        setError(describeApiError(failure));
      } else {
        notifyError(describeApiError(failure));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      dirty={Boolean(name.trim())}
      title={t("newGame")}
      description={t("gameDescription")}
      hideDescription
      onOpenChange={change}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <FormDialogBody>
          <Field label={t("name")} htmlFor="game-name" error={error}>
            <FieldControl>
              <Input
                id="game-name"
                autoComplete="off"
                maxLength={NAME_MAX_LENGTH}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </FieldControl>
          </Field>
        </FormDialogBody>
        <FormDialogFooter submitting={create.isPending} submitDisabled={!canSubmit} submitLabel={t("createGame")} />
      </form>
    </FormDialog>
  );
}
