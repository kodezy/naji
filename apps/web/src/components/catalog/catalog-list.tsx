import { NAME_MAX_LENGTH } from "@naji/schemas";
import type { TFunction } from "i18next";
import { Check, type LucideIcon, Plus, SearchX, TriangleAlert, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { CatalogCreateDialog, type CreateSuggestions } from "@/components/catalog/catalog-create-dialog";
import type { CatalogNoun } from "@/components/catalog/catalog-noun";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyFrame } from "@/components/ui/empty-frame";
import { Input } from "@/components/ui/input";
import { RowActions } from "@/components/ui/row-actions";
import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { sameFoldedName } from "@/shared/format/name";

type Item = { id: string; name: string; referenceId?: string | null };

type CatalogListProps<T extends Item> = {
  noun: CatalogNoun;
  items: T[];
  loading: boolean;
  failed: boolean;
  creating: boolean;
  emptyIcon: LucideIcon;
  createPrefix?: ReactNode;
  createExtra?: ReactNode;
  suggestions?: CreateSuggestions;
  records?: Item[];
  toolbar?: ReactNode;
  footer?: ReactNode;
  onClearSearch?: () => void;
  canDelete?: (item: T) => boolean;
  renderPrefix?: (item: T) => ReactNode;
  renderMeta?: (item: T) => ReactNode;
  onCreatingChange: (open: boolean) => void;
  onRetry: () => void;
  onCreate: (name: string) => Promise<unknown>;
  onRename: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
};

export function CatalogList<T extends Item>(props: CatalogListProps<T>) {
  const { t } = useTranslation("catalog");
  const { t: common } = useTranslation("common");
  const { noun, items, loading, failed, creating, emptyIcon: EmptyIcon, createPrefix, createExtra } = props;
  const { records = items, toolbar, footer, onClearSearch, canDelete = () => true } = props;
  const { renderPrefix, renderMeta, onCreatingChange } = props;
  const [editing, setEditing] = useState<Item & { error?: string }>();
  const [deleting, setDeleting] = useState<T>();
  const [deletePending, setDeletePending] = useState(false);
  const [returnFocusTo, setReturnFocusTo] = useState<string>();
  const editButtons = useRef(new Map<string, HTMLButtonElement>());
  const copy = kindCopy(t, noun);
  const renameError = editing?.error ?? (editing && nameSuggestion(editing.name, editing.id));

  useEffect(() => {
    if (returnFocusTo && !editing) {
      editButtons.current.get(returnFocusTo)?.focus();
      setReturnFocusTo(undefined);
    }
  }, [editing, returnFocusTo]);

  function nameSuggestion(name: string, excludeId?: string): string | undefined {
    if (!isUniqueByCase(noun) || !name.trim()) {
      return undefined;
    }

    const match = records.find((item) => item.id !== excludeId && sameFoldedName(item.name, name));

    return match ? t(`kinds.${noun}.matchingName`, { name: match.name }) : undefined;
  }

  async function renameItem(id: string, name: string) {
    try {
      await props.onRename(id, name);
      stopEditing();
    } catch (failure) {
      if (isUniqueByCase(noun) && isDuplicateName(failure)) {
        setEditing((current) =>
          current?.id === id && current.name.trim() === name
            ? { ...current, error: describeApiError(failure) }
            : current,
        );

        return;
      }

      notifyError(describeApiError(failure));
    }
  }

  function stopEditing() {
    setReturnFocusTo(editing?.id);
    setEditing(undefined);
  }

  function saveRename(event: FormEvent) {
    event.preventDefault();

    const name = editing?.name.trim();

    if (editing && name) {
      renameItem(editing.id, name);
    }
  }

  async function confirmDelete() {
    if (!deleting) {
      return;
    }

    setDeletePending(true);

    try {
      await props.onDelete(deleting.id);
      notifySuccess(copy.deleted);
    } catch (failure) {
      notifyError(t(`kinds.${noun}.notDeleted`, { reason: describeApiError(failure) }));
    }

    setDeletePending(false);
    setDeleting(undefined);
  }

  const addButton = (
    <Button type="button" onClick={() => onCreatingChange(true)}>
      <Plus />
      {copy.new}
    </Button>
  );

  return (
    <div className="flex min-h-34 flex-col gap-3 md:min-h-31" aria-busy={loading}>
      {toolbar}
      {loading ? (
        <div className="flex flex-col gap-2" data-slot="catalog-loading">
          {["a", "b", "c"].map((id) => (
            <Skeleton key={id} className="h-10 w-full md:h-9" />
          ))}
        </div>
      ) : failed ? (
        <EmptyFrame
          dashed
          icon={<TriangleAlert />}
          title={copy.loadFailed}
          description={t("loadFailedHint")}
          action={
            <Button variant="outline" onClick={props.onRetry}>
              {t("tryAgain")}
            </Button>
          }
        />
      ) : items.length === 0 && onClearSearch ? (
        <EmptyFrame
          dashed
          icon={<SearchX />}
          title={t("noResults")}
          description={t("noResultsHint")}
          action={
            <Button type="button" variant="outline" onClick={onClearSearch}>
              {t("clearSearch")}
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyFrame dashed icon={<EmptyIcon />} title={copy.empty} description={copy.emptyHint} action={addButton} />
      ) : (
        <div className="rounded-lg border">
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id} className="flex min-h-10 items-center gap-2 px-3 md:min-h-9">
                {editing?.id === item.id ? (
                  <form onSubmit={saveRename} className="flex min-w-0 flex-1 flex-col gap-1 py-1">
                    <div className="flex items-center gap-1">
                      <Input
                        autoFocus
                        aria-label={copy.rename}
                        aria-invalid={Boolean(renameError)}
                        aria-describedby={renameError ? `rename-${item.id}-error` : undefined}
                        autoComplete="off"
                        maxLength={NAME_MAX_LENGTH}
                        value={editing.name}
                        onChange={(event) => setEditing({ id: item.id, name: event.target.value })}
                        onKeyDown={(event) => event.key === "Escape" && stopEditing()}
                      />
                      <Button type="submit" variant="ghost" size="icon-sm" aria-label={t("saveName")}>
                        <Check />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("cancelRename")}
                        onClick={stopEditing}
                      >
                        <X />
                      </Button>
                    </div>
                    {renameError && (
                      <p id={`rename-${item.id}-error`} role="alert" className="text-xs text-destructive">
                        {renameError}
                      </p>
                    )}
                  </form>
                ) : (
                  <>
                    {renderPrefix?.(item)}
                    <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                    {renderMeta?.(item)}
                    <RowActions
                      name={item.name}
                      editRef={(element) => {
                        if (element) {
                          editButtons.current.set(item.id, element);
                        } else {
                          editButtons.current.delete(item.id);
                        }
                      }}
                      onEdit={() => setEditing({ id: item.id, name: item.name })}
                      onDelete={canDelete(item) ? () => setDeleting(item) : undefined}
                    />
                  </>
                )}
              </li>
            ))}
          </ul>
          {footer}
        </div>
      )}
      <ConfirmDialog
        open={deleting !== undefined}
        title={t(`kinds.${noun}.deleteTitle`, { name: deleting?.name ?? copy.fallbackName })}
        description={copy.deleteDescription}
        confirmLabel={common("delete")}
        pending={deletePending}
        onConfirm={confirmDelete}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      />
      <CatalogCreateDialog
        noun={noun}
        open={creating}
        createPrefix={createPrefix}
        createExtra={createExtra}
        suggestions={props.suggestions}
        records={records}
        nameSuggestion={nameSuggestion}
        onOpenChange={onCreatingChange}
        onCreate={props.onCreate}
      />
    </div>
  );
}

function kindCopy(t: TFunction<"catalog">, noun: CatalogNoun) {
  return {
    new: t(`kinds.${noun}.new`),
    deleted: t(`kinds.${noun}.deleted`),
    fallbackName: t(`kinds.${noun}.fallbackName`),
    deleteDescription: t(`kinds.${noun}.deleteDescription`),
    loadFailed: t(`kinds.${noun}.loadFailed`),
    rename: t(`kinds.${noun}.rename`),
    empty: t(`kinds.${noun}.empty`),
    emptyHint: t(`kinds.${noun}.emptyHint`),
  };
}

function isUniqueByCase(noun: CatalogNoun): noun is Exclude<CatalogNoun, "account"> {
  return noun !== "account";
}
