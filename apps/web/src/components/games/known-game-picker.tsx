import { NAME_MAX_LENGTH, type ReferenceGame } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useLocale } from "@/shared/i18n/store";
import { findGames } from "@/shared/reference/known-games";
import { referenceName } from "@/shared/reference/reference-name";

type KnownGamePickerProps = {
  games: ReferenceGame[];
  search: string;
  label: string;
  onSearchChange: (search: string) => void;
  onPick: (game: ReferenceGame) => void;
};

export function KnownGamePicker({ games, search, label, onSearchChange, onPick }: KnownGamePickerProps) {
  const { t } = useTranslation("catalog");
  const locale = useLocale();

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
          {findGames(games, search.trim(), locale).map((game) => (
            <CommandItem key={game.id} value={game.id} className="min-h-10 md:min-h-9" onSelect={() => onPick(game)}>
              <span className="min-w-0 flex-1 truncate">{referenceName(game.names, locale)}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
