import { NAME_MAX_LENGTH, type ReferenceGame } from "@naji/schemas";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { MultiPicker } from "@/components/filters/multi-picker";
import { KnownGamePicker } from "@/components/games/known-game-picker";
import { Button } from "@/components/ui/button";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { useGames } from "@/hooks/use-catalog";
import { useCreateCatalogItem } from "@/hooks/use-catalog-mutations";
import { useReferenceGames, useReferenceServers } from "@/hooks/use-reference";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { sameFoldedName } from "@/shared/format/name";
import { useFormat } from "@/shared/i18n/use-format";
import { referenceName } from "@/shared/reference/reference-name";

type NewGameDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

type Choice = { known?: ReferenceGame; suggestedName: string };

export function NewGameDialog({ open, onOpenChange }: NewGameDialogProps) {
  const { t } = useTranslation("catalog");
  const { locale, quantity } = useFormat();
  const navigate = useNavigate();
  const create = useCreateCatalogItem("games");
  const games = useGames();
  const knownGames = useReferenceGames();
  const [search, setSearch] = useState("");
  const [choice, setChoice] = useState<Choice>();
  const [name, setName] = useState("");
  const [serverIds, setServerIds] = useState<string[]>([]);
  const [rejectedName, setRejectedName] = useState<string>();
  const known = choice?.known;
  const servers = useReferenceServers(known?.serverCount ? known.id : undefined).data ?? [];
  const hasKnownGames = knownGames.isPending || Boolean(knownGames.data?.length);
  const picking = hasKnownGames && !choice;
  const canSubmit = Boolean(name.trim());
  const existing = rejectedName ? games.data?.find((game) => sameFoldedName(game.name, rejectedName)) : undefined;

  function change(next: boolean) {
    setSearch("");
    choose(undefined);
    onOpenChange(next);
  }

  function choose(next: Choice | undefined) {
    setChoice(next);
    setName(next?.suggestedName ?? "");
    setServerIds([]);
    setRejectedName(undefined);
  }

  function changeName(next: string) {
    setName(next);
    setRejectedName(undefined);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    try {
      const game = await create.mutateAsync({
        name: name.trim(),
        reference: known && { gameId: known.id, serverIds, locale },
      });

      change(false);
      notifySuccess(t("gameCreated"));
      await navigate({ to: "/games/$gameId", params: { gameId: game.id }, search: { tab: undefined } });
    } catch (failure) {
      if (isDuplicateName(failure)) {
        setRejectedName(name);
        void games.refetch();
      } else {
        notifyError(describeApiError(failure));
      }
    }
  }

  return (
    <FormDialog
      open={open}
      dirty={!picking && (name.trim() !== (known ? choice.suggestedName : "") || serverIds.length > 0)}
      title={t("newGame")}
      description={t(picking ? "newGameHint" : "gameDescription")}
      hideDescription
      onOpenChange={change}
    >
      {picking ? (
        <FormDialogBody>
          <KnownGamePicker
            games={knownGames.data ?? []}
            search={search}
            label={t("searchOrTypeGame")}
            onSearchChange={setSearch}
            onPick={(game) => choose({ known: game, suggestedName: referenceName(game.names, locale) })}
            onCreate={(typed) => choose({ suggestedName: typed })}
          />
        </FormDialogBody>
      ) : (
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <FormDialogBody>
            {choice && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2.5 self-start text-muted-foreground"
                onClick={() => choose(undefined)}
              >
                <ArrowLeft />
                {t("backToKnownGames")}
              </Button>
            )}
            <div className="flex flex-col gap-1.5">
              <Field label={t("name")} htmlFor="game-name" error={rejectedName && "DUPLICATE_NAME"}>
                <FieldControl>
                  <Input
                    id="game-name"
                    autoFocus
                    autoComplete="off"
                    maxLength={NAME_MAX_LENGTH}
                    value={name}
                    onChange={(event) => changeName(event.target.value)}
                  />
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
            {servers.length > 0 && (
              <MultiPicker
                label={t("serversOptional")}
                noneLabel={t("noServersChosen")}
                summary={serverIds.length > 0 ? t("serversSelected", { count: serverIds.length }) : undefined}
                searchLabel={t("searchServer")}
                clearLabel={t("clearServers")}
                removeLabel={(server) => t("removeNamed", { name: server })}
                options={servers}
                value={serverIds}
                onChange={setServerIds}
              />
            )}
            {known && (
              <p className="text-sm text-muted-foreground">
                {t("includesItems", { count: known.itemCount, quantity: quantity(known.itemCount) })}
              </p>
            )}
          </FormDialogBody>
          <FormDialogFooter submitting={create.isPending} submitDisabled={!canSubmit} submitLabel={t("createGame")} />
        </form>
      )}
    </FormDialog>
  );
}
