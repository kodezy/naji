import { cn } from "@/shared/cn";
import type { ContextualOption } from "@/shared/filters/option-label";

export function FilterOptionLabel({ option, stacked = false }: { option: ContextualOption; stacked?: boolean }) {
  return (
    <span className={cn("min-w-0", stacked ? "flex flex-col" : "truncate")}>
      <span className={stacked ? "truncate" : undefined}>{option.name}</span>
      {option.game && (
        <span className={cn("truncate text-muted-foreground", stacked && "text-xs")}>
          {!stacked && " · "}
          {option.game}
        </span>
      )}
    </span>
  );
}
