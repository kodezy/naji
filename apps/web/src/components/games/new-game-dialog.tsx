import { NAME_MAX_LENGTH, type ReferenceGame } from "@naji/schemas";
import { Link, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { CreatableCombobox } from "@/components/catalog/creatable-combobox";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { useGames } from "@/hooks/use-catalog";
import { useCreateCatalogItem } from "@/hooks/use-catalog-mutations";
import { useReferenceGames } from "@/hooks/use-reference";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { sameFoldedName } from "@/shared/format/name";
import { useFormat } from "@/shared/i18n/use-format";
import { findGames, gameNames } from "@/shared/reference/known-games";
import { referenceName } from "@/shared/reference/reference-name";

type NewGameDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

export function NewGameDialog({ open, onOpenChange }: NewGameDialogProps) {
  const { t } = useTranslation("catalog");
  const { locale, quantity } = useFormat();
  const navigate = useNavigate();
  const create = useCreateCatalogItem("games");
  const games = useGames();
  const reference = useReferenceGames();
  const [search, setSearch] = useState("");
  const [known, setKnown] = useState<ReferenceGame>();
  const [name, setName] = useState("");
  const [rejectedName, setRejectedName] = useState<string>();
  const knownGames = reference.data ?? [];
  const hasKnownGames = reference.isPending || knownGames.length > 0;
  const chosenName = known ? referenceName(known.names, locale) : name.trim();
  const existing = rejectedName ? games.data?.find((game) => sameFoldedName(game.name, rejectedName)) : undefined;
  const found = findGames(knownGames, search, locale);

  function change(next: boolean) {
    changeName("");
    onOpenChange(next);
  }

  function changeName(next: string) {
    setKnown(undefined);
    setName(next);
    setRejectedName(undefined);
  }

  function pick(id: string) {
    changeName("");
    setKnown(knownGames.find((game) => game.id === id));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!chosenName || create.isPending) {
      return;
    }

    try {
      const game = await create.mutateAsync({ name: chosenName, reference: known && { gameId: known.id, locale } });

      change(false);
      notifySuccess(t("gameCreated"));
      await navigate({ to: "/games/$gameId", params: { gameId: game.id }, search: { tab: undefined } });
    } catch (failure) {
      if (isDuplicateName(failure)) {
        setRejectedName(chosenName);
        void games.refetch();
      } else {
        notifyError(describeApiError(failure));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      dirty={chosenName !== ""}
      title={t("newGame")}
      description={t("gameDescription")}
      hideDescription
      onOpenChange={change}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <FormDialogBody>
          <div className="flex flex-col gap-1.5">
            <Field label={t("name")} htmlFor="game-name" error={rejectedName && "DUPLICATE_NAME"}>
              <FieldControl>
                {hasKnownGames ? (
                  <CreatableCombobox
                    id="game-name"
                    label={t("name")}
                    placeholder={t("searchOrTypeGame")}
                    searchPlaceholder={t("searchOrTypeGame")}
                    createLabel={(typed) => t("createNamed", { name: typed })}
                    newLabel={(typed) => typed}
                    emptyText={t("noKnownGames")}
                    value={known?.id ?? ""}
                    selectedName={known && chosenName}
                    pendingName={name}
                    options={found.map((game) => ({
                      id: game.id,
                      name: referenceName(game.names, locale),
                      aliases: gameNames(game),
                    }))}
                    ranked={{ summary: search ? t("resultCount", { count: found.length }) : "" }}
                    allowCreate
                    onSearchChange={setSearch}
                    onSelect={pick}
                    onCreate={changeName}
                  />
                ) : (
                  <Input
                    id="game-name"
                    autoComplete="off"
                    maxLength={NAME_MAX_LENGTH}
                    value={name}
                    onChange={(event) => changeName(event.target.value)}
                  />
                )}
              </FieldControl>
            </Field>
            {existing && (
              <Link
                to="/games/$gameId"
                params={{ gameId: existing.id }}
                search={{ tab: undefined }}
                onClick={() => change(false)}
                className="self-start rounded-sm text-xs underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("openNamed", { name: existing.name })}
              </Link>
            )}
          </div>
          {known && (
            <p className="text-sm text-muted-foreground">
              {t(known.serverCount > 0 ? "includesServersAndItems" : "includesItems", {
                count: known.itemCount,
                quantity: quantity(known.itemCount),
              })}
            </p>
          )}
        </FormDialogBody>
        <FormDialogFooter submitting={create.isPending} submitDisabled={!chosenName} submitLabel={t("createGame")} />
      </form>
    </FormDialog>
  );
}
