import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Item = { id: string; name: string };

type NamedListProps<T extends Item> = {
  noun: string;
  items: T[];
  emptyText: string;
  createExtra?: ReactNode;
  renderMeta?: (item: T) => ReactNode;
  onCreate: (name: string) => Promise<unknown>;
  onRename: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
};

export function NamedList<T extends Item>(props: NamedListProps<T>) {
  const { noun, items, emptyText, createExtra, renderMeta } = props;
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<Item>();
  const [deleting, setDeleting] = useState<T>();
  const [error, setError] = useState<string>();

  async function run(action: () => Promise<unknown>, done: () => void) {
    setError(undefined);

    try {
      await action();
      done();
    } catch (failure) {
      setError(describeCatalogError(failure, noun));
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();

    const name = newName.trim();

    if (name) {
      run(
        () => props.onCreate(name),
        () => setNewName(""),
      );
    }
  }

  function saveRename(event: FormEvent) {
    event.preventDefault();

    const name = editing?.name.trim();

    if (editing && name) {
      run(
        () => props.onRename(editing.id, name),
        () => setEditing(undefined),
      );
    }
  }

  function confirmDelete() {
    const target = deleting;

    setDeleting(undefined);

    if (target) {
      run(
        () => props.onDelete(target.id),
        () => undefined,
      );
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={add} className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={`New ${noun} name`}
          placeholder={`New ${noun}`}
          autoComplete="off"
          className="w-full sm:w-64"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        {createExtra}
        <Button type="submit" variant="outline" disabled={!newName.trim()}>
          <Plus />
          Add {noun}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id} className="flex min-h-10 items-center gap-2 px-3 py-1">
              {editing?.id === item.id ? (
                <form onSubmit={saveRename} className="flex flex-1 items-center gap-1">
                  <Input
                    autoFocus
                    aria-label={`Rename ${noun}`}
                    autoComplete="off"
                    value={editing.name}
                    onChange={(event) => setEditing({ id: item.id, name: event.target.value })}
                    onKeyDown={(event) => event.key === "Escape" && setEditing(undefined)}
                  />
                  <Button type="submit" variant="ghost" size="icon-sm" aria-label="Save name">
                    <Check />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Cancel rename"
                    onClick={() => setEditing(undefined)}
                  >
                    <X />
                  </Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 truncate font-medium">{item.name}</span>
                  {renderMeta?.(item)}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Rename ${item.name}`}
                    onClick={() => setEditing({ id: item.id, name: item.name })}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => setDeleting(item)}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <AlertDialog open={deleting !== undefined} onOpenChange={(open) => !open && setDeleting(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It is kept if transactions or other records still use this {noun}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
