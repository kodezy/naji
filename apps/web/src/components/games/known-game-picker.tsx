import { matchRank, NAME_MAX_LENGTH, type ReferenceGame } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { sameFoldedName } from "@/shared/format/name";
import type { Locale } from "@/shared/i18n/locale";
import { useLocale } from "@/shared/i18n/store";
import { referenceName } from "@/shared/reference/reference-name";

type KnownGamePickerProps = {
  games: ReferenceGame[];
  search: string;
  label: string;
  onSearchChange: (search: string) => void;
  onPick: (game: ReferenceGame) => void;
  onCreate?: (name: string) => void;
};

export function KnownGamePicker({ games, search, label, onSearchChange, onPick, onCreate }: KnownGamePickerProps) {
  const { t } = useTranslation("catalog");
  const locale = useLocale();
  const typed = search.trim();
  const found = findGames(games, typed, locale);
  const canCreate = onCreate && typed !== "" && !games.some((game) => gameNames(game).some(isTyped));

  function isTyped(name: string) {
    return sameFoldedName(name, typed);
  }

  return (
    <Command shouldFilter={false} label={label} className="h-auto min-h-0 rounded-md border">
      <CommandInput
        autoFocus
        aria-label={label}
        maxLength={NAME_MAX_LENGTH}
        placeholder={label}
        value={search}
        onValueChange={onSearchChange}
      />
      <CommandList aria-label={t("games")}>
        <CommandEmpty>{t("noKnownGames")}</CommandEmpty>
        <CommandGroup>
          {found.map((game) => (
            <CommandItem key={game.id} value={game.id} className="min-h-10 md:min-h-9" onSelect={() => onPick(game)}>
              <span className="min-w-0 flex-1 truncate">{referenceName(game.names, locale)}</span>
            </CommandItem>
          ))}
          {canCreate && (
            <CommandItem value="__create__" className="min-h-10 md:min-h-9" onSelect={() => onCreate(typed)}>
              <span className="min-w-0 flex-1 truncate">{t("createNamed", { name: typed })}</span>
            </CommandItem>
          )}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function findGames(games: ReferenceGame[], typed: string, locale: Locale): ReferenceGame[] {
  const byName = games.toSorted((a, b) =>
    referenceName(a.names, locale).localeCompare(referenceName(b.names, locale), locale),
  );

  if (!typed) {
    return byName;
  }

  return byName
    .flatMap((game) => {
      const ranks = [...gameNames(game), game.slug].flatMap((name) => matchRank(name, typed) ?? []);

      return ranks.length > 0 ? [{ game, rank: Math.min(...ranks) }] : [];
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ game }) => game);
}

function gameNames({ names }: ReferenceGame): string[] {
  return Object.values(names).flatMap((name) => name ?? []);
}
