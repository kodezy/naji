import { matchRank, type ReferenceCategoryRef, type ReferenceNames } from "@naji/schemas";

import { sameFoldedName } from "@/shared/format/name";
import type { Locale } from "@/shared/i18n/locale";
import { referenceName } from "@/shared/reference/reference-name";

export type OwnedRecord = { id: string; name: string; referenceId?: string | null };

export type Suggestion = { id: string; names: ReferenceNames; category?: ReferenceCategoryRef };

export type SuggestedOption = { id: string; name: string; aliases?: string[]; suggestion?: Suggestion };

export function mergeSuggestions(
  records: OwnedRecord[],
  suggestions: Suggestion[],
  typed: string,
  locale: Locale,
): SuggestedOption[] {
  const suggestionsById = new Map(suggestions.map((suggestion) => [suggestion.id, suggestion]));
  const ownedIds = new Set(records.map(({ referenceId }) => referenceId));
  const ownedNames = new Set(records.map(({ name }) => foldName(name)));
  const owned = records.map((record) => {
    const linked = record.referenceId ? suggestionsById.get(record.referenceId) : undefined;

    return {
      option: { id: record.id, name: record.name },
      names: [record.name, ...(linked ? namesOf(linked) : [])],
      isOwned: true,
    };
  });
  const offered = suggestions
    .filter(({ id }) => !ownedIds.has(id))
    .filter((suggestion) => !namesOf(suggestion).some((name) => ownedNames.has(foldName(name))))
    .map((suggestion) => {
      const names = namesOf(suggestion);

      return {
        option: { id: suggestion.id, name: referenceName(suggestion.names, locale), aliases: names, suggestion },
        names,
        isOwned: false,
      };
    });

  return [...owned, ...offered]
    .flatMap((candidate) => {
      const rank = bestRank(candidate.names, typed);

      return rank === null ? [] : [{ ...candidate, rank }];
    })
    .toSorted(
      (a, b) =>
        a.rank - b.rank ||
        Number(b.isOwned) - Number(a.isOwned) ||
        a.option.name.localeCompare(b.option.name, locale, { numeric: true }),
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

function namesOf({ names }: Suggestion): string[] {
  return Object.values(names).flatMap((name) => name ?? []);
}

function foldName(name: string): string {
  return name.trim().toLowerCase();
}
