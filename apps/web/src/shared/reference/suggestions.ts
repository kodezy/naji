import { matchRank, type ReferenceCategoryRef } from "@naji/schemas";

import { sameFoldedName } from "@/shared/format/name";

export type OwnedRecord = { id: string; name: string; referenceId?: string | null };

export type Suggestion = { id: string; name: string; category?: ReferenceCategoryRef };

export type SuggestedOption = { id: string; name: string; suggestion?: Suggestion };

export function mergeSuggestions(records: OwnedRecord[], suggestions: Suggestion[], typed: string): SuggestedOption[] {
  const suggestionsById = new Map(suggestions.map((suggestion) => [suggestion.id, suggestion]));
  const ownedIds = new Set(records.map(({ referenceId }) => referenceId));
  const ownedNames = new Set(records.map(({ name }) => foldName(name)));
  const owned = records.map((record) => {
    const linked = record.referenceId ? suggestionsById.get(record.referenceId) : undefined;

    return {
      option: { id: record.id, name: record.name },
      names: [record.name, ...(linked ? [linked.name] : [])],
      isOwned: true,
    };
  });
  const offered = suggestions
    .filter(({ id }) => !ownedIds.has(id))
    .filter(({ name }) => !ownedNames.has(foldName(name)))
    .map((suggestion) => ({
      option: { id: suggestion.id, name: suggestion.name, suggestion },
      names: [suggestion.name],
      isOwned: false,
    }));

  return [...owned, ...offered]
    .flatMap((candidate) => {
      const rank = bestRank(candidate.names, typed);

      return rank === null ? [] : [{ ...candidate, rank }];
    })
    .toSorted(
      (a, b) =>
        a.rank - b.rank ||
        Number(b.isOwned) - Number(a.isOwned) ||
        a.option.name.localeCompare(b.option.name, "en", { numeric: true }),
    )
    .map(({ option }) => option);
}

function bestRank(names: string[], typed: string): number | null {
  if (!typed) {
    return 0;
  }

  const ranks = names.flatMap((name) => (sameFoldedName(name, typed) ? 0 : (matchRank(name, typed) ?? [])));

  return ranks.length > 0 ? Math.min(...ranks) : null;
}

function foldName(name: string): string {
  return name.trim().toLowerCase();
}
