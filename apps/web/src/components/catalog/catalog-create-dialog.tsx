import { NAME_MAX_LENGTH } from "@naji/schemas";
import { type FormEvent, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import type { CatalogNoun } from "@/components/catalog/catalog-noun";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { cn } from "@/shared/cn";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type CatalogCreateDialogProps = {
  noun: CatalogNoun;
  open: boolean;
  createPrefix?: ReactNode;
  createExtra?: ReactNode;
  nameSuggestion?: (name: string) => string | undefined;
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string) => Promise<unknown>;
};

export function CatalogCreateDialog({
  noun,
  open,
  createPrefix,
  createExtra,
  nameSuggestion,
  onOpenChange,
  onCreate,
}: CatalogCreateDialogProps) {
  const { t } = useTranslation("catalog");
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const nameId = `new-${noun}-name`;

  function change(next: boolean) {
    if (!next) {
      setName("");
      setError(undefined);
    }

    onOpenChange(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    const next = name.trim();

    if (!next || submitting) {
      return;
    }

    setError(undefined);
    setSubmitting(true);

    try {
      await onCreate(next);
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
      dirty={name.trim() !== ""}
      title={t(`kinds.${noun}.title`)}
      description={t("nameDescription")}
      hideDescription
      onOpenChange={change}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <FormDialogBody>
          <Field label={t("name")} htmlFor={nameId} error={error ?? nameSuggestion?.(name)}>
            <div className="relative">
              {createPrefix && <div className="absolute top-1/2 left-1 z-10 -translate-y-1/2">{createPrefix}</div>}
              <FieldControl>
                <Input
                  id={nameId}
                  autoComplete="off"
                  maxLength={NAME_MAX_LENGTH}
                  value={name}
                  className={cn(createPrefix && "pl-10 md:pl-9")}
                  onChange={(event) => {
                    setName(event.target.value);
                    setError(undefined);
                  }}
                />
              </FieldControl>
            </div>
          </Field>
          {createExtra}
        </FormDialogBody>
        <FormDialogFooter
          submitting={submitting}
          submitDisabled={!name.trim()}
          submitLabel={t(`kinds.${noun}.create`)}
        />
      </form>
    </FormDialog>
  );
}
