import type { Category, ReferenceCategoryRef, ReferenceInput } from "@naji/schemas";

import { sameFoldedName } from "@/shared/format/name";

export type ReferencePick = ReferenceInput & { name: string; category?: ReferenceCategoryRef };

export function toReferenceInput({ referenceId }: ReferencePick): ReferenceInput {
  return { referenceId };
}

export function findPickedCategory(categories: Category[], picked: ReferenceCategoryRef): Category | undefined {
  return (
    categories.find(({ referenceId }) => referenceId === picked.id) ??
    categories.find(({ name }) => sameFoldedName(name, picked.name))
  );
}
