import { matchRank, type ReferenceCategoryRef } from "@naji/schemas";

import { sameFoldedName } from "@/shared/format/name";

export type OwnedRecord = { name: string; referenceId?: string | null };

export type Suggestion = { id: string; name: string; category?: ReferenceCategoryRef };

export function offeredNames(records: OwnedRecord[], known: Suggestion[], typed: string): Suggestion[] {
  const registeredIds = new Set(records.map(({ referenceId }) => referenceId));
  const registeredNames = new Set(records.map(({ name }) => foldName(name)));
  const unregistered = known.filter(({ id, name }) => !registeredIds.has(id) && !registeredNames.has(foldName(name)));

  if (!typed) {
    return unregistered;
  }

  return unregistered
    .flatMap((suggestion) => {
      const rank = sameFoldedName(suggestion.name, typed) ? 0 : matchRank(suggestion.name, typed);

      return rank === null ? [] : [{ suggestion, rank }];
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ suggestion }) => suggestion);
}

function foldName(name: string): string {
  return name.trim().toLowerCase();
}
