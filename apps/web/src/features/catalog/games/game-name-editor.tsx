import { type Game, NAME_MAX_LENGTH } from "@naji/schemas";
import { type FormEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { describeApiError } from "@/shared/api/describe-error";
import { useUpdateCollectionItem } from "@/shared/api/use-collection-mutations";
import { cn } from "@/shared/cn";

type GameNameEditorProps = {
  game: Game;
  className?: string;
  inputClassName?: string;
  onClose: () => void;
};

export function GameNameEditor({ game, className, inputClassName, onClose }: GameNameEditorProps) {
  const { t } = useTranslation("catalog");
  const update = useUpdateCollectionItem("games");
  const [name, setName] = useState(game.name);
  const [error, setError] = useState<string>();
  const cancelled = useRef(false);

  async function save(event: FormEvent) {
    event.preventDefault();

    if (cancelled.current || update.isPending) {
      return;
    }

    const next = name.trim();

    if (!next || next === game.name) {
      onClose();
      return;
    }

    try {
      await update.mutateAsync({ id: game.id, body: { name: next } });
      onClose();
    } catch (failure) {
      setError(describeApiError(failure));
    }
  }

  return (
    <form onSubmit={save} className={cn("min-w-0 flex-1", className)}>
      <Input
        autoFocus
        aria-label={t("gameName")}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        maxLength={NAME_MAX_LENGTH}
        className={inputClassName}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={(event) => event.currentTarget.form?.requestSubmit()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            cancelled.current = true;
            onClose();
          }
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
