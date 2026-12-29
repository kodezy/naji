import { NAME_MAX_LENGTH } from "@naji/schemas";
import { type FormEvent, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import type { SuggestionKind } from "@/features/catalog/reference/api/use-reference";
import { ReferenceCombobox } from "@/features/catalog/reference/components/reference-combobox";
import type { ReferencePick } from "@/features/catalog/reference/utils/reference-pick";
import type { OwnedRecord } from "@/features/catalog/reference/utils/suggestions";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { cn } from "@/shared/cn";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

export type CatalogNoun = "account" | "server" | "asset" | "service" | "category" | "serviceCategory";

export type CreateSuggestions = {
  kind: SuggestionKind;
  referenceGameId: string | null;
  picked: ReferencePick | null;
  onPick: (pick: ReferencePick | null) => void;
};

type CatalogCreateDialogProps = {
  noun: CatalogNoun;
  open: boolean;
  createPrefix?: ReactNode;
  createExtra?: ReactNode;
  suggestions?: CreateSuggestions;
  records?: OwnedRecord[];
  nameSuggestion?: (name: string) => string | undefined;
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string) => Promise<unknown>;
};

export function CatalogCreateDialog({
  noun,
  open,
  createPrefix,
  createExtra,
  suggestions,
  records = [],
  nameSuggestion,
  onOpenChange,
  onCreate,
}: CatalogCreateDialogProps) {
  const { t } = useTranslation("catalog");
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const nameId = `new-${noun}-name`;
  const picked = suggestions?.picked ?? null;
  const chosenName = picked?.name ?? name.trim();

  function changeName(next: string) {
    setName(next);
    setError(undefined);
    suggestions?.onPick(null);
  }

  function pick(next: ReferencePick) {
    changeName("");
    suggestions?.onPick(next);
  }

  function change(next: boolean) {
    if (!next) {
      changeName("");
    }

    onOpenChange(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!chosenName || submitting) {
      return;
    }

    setError(undefined);
    setSubmitting(true);

    try {
      await onCreate(chosenName);
      change(false);
      notifySuccess(t(`kinds.${noun}.created`));
    } catch (failure) {
      if (isDuplicateName(failure)) {
        setError(describeApiError(failure));
      } else {
        notifyError(describeApiError(failure));
      }
    }

    setSubmitting(false);
  }

  return (
    <FormDialog
      open={open}
      dirty={chosenName !== ""}
      title={t(`kinds.${noun}.title`)}
      description={t("nameDescription")}
      hideDescription
      onOpenChange={change}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <FormDialogBody>
          <Field label={t("name")} htmlFor={nameId} error={error ?? nameSuggestion?.(name)}>
            {suggestions?.referenceGameId ? (
              <FieldControl>
                <ReferenceCombobox
                  id={nameId}
                  kind={suggestions.kind}
                  referenceGameId={suggestions.referenceGameId}
                  records={records}
                  picked={picked}
                  label={t("name")}
                  placeholder={t("searchOrTypeName")}
                  searchPlaceholder={t("searchOrTypeName")}
                  createLabel={(typed) => t("createNamed", { name: typed })}
                  newLabel={(typed) => typed}
                  pendingName={name}
                  allowCreate
                  onPick={pick}
                  onCreate={changeName}
                />
              </FieldControl>
            ) : (
              <div className="relative">
                {createPrefix && <div className="absolute top-1/2 left-1 z-10 -translate-y-1/2">{createPrefix}</div>}
                <FieldControl>
                  <Input
                    id={nameId}
                    autoComplete="off"
                    maxLength={NAME_MAX_LENGTH}
                    value={name}
                    className={cn(createPrefix && "pl-10 md:pl-9")}
                    onChange={(event) => changeName(event.target.value)}
                  />
                </FieldControl>
              </div>
            )}
          </Field>
          {createExtra}
        </FormDialogBody>
        <FormDialogFooter
          submitting={submitting}
          submitDisabled={!chosenName}
          submitLabel={t(`kinds.${noun}.create`)}
        />
      </form>
    </FormDialog>
  );
}
