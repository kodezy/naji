import { MAX_FILTER_IDS } from "@naji/schemas";
import { ChevronsUpDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { FilterOptionLabel } from "@/components/filters/filter-option-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/cn";
import { type ContextualOption, optionText } from "@/shared/filters/option-label";

type FilterSelectProps = {
  label: string;
  allLabel: string;
  searchPlaceholder: string;
  clearLabel: string;
  emptyText?: string;
  values: string[];
  options: ContextualOption[];
  limit?: number;
  className?: string;
  summary?: string;
  clearable?: boolean;
  disabled?: boolean;
  updating?: boolean;
  footer?: ReactNode;
  onChange: (values: string[]) => void;
};

export function FilterSelect({
  label,
  allLabel,
  searchPlaceholder,
  clearLabel,
  emptyText,
  values,
  options,
  limit = MAX_FILTER_IDS,
  className,
  summary,
  clearable = values.length > 0,
  disabled,
  updating,
  footer,
  onChange,
}: FilterSelectProps) {
  const { t } = useTranslation("filters");
  const [open, setOpen] = useState(false);
  const summaryId = useId();
  const selectedId = useId();
  const selected = values.length === 1 ? options.find(({ id }) => id === values[0]) : undefined;
  const atLimit = values.length >= limit;

  function toggle(id: string) {
    onChange(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-label={label}
          aria-describedby={summaryId}
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between font-normal text-base md:text-sm", className)}
        >
          <span id={summaryId} className={cn("min-w-0 truncate", values.length === 0 && "text-muted-foreground")}>
            {summary ?? (selected ? <FilterOptionLabel option={selected} /> : allLabel)}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {!summary && values.length > 1 && <Badge>{values.length}</Badge>}
            <ChevronsUpDown className="text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 max-w-(--radix-popover-content-available-width) p-0"
      >
        <span id={selectedId} className="sr-only">
          {t("optionSelected")}
        </span>
        <Command label={searchPlaceholder}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList label={label}>
            <CommandEmpty>{emptyText ?? t("noResults")}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const { id, name, game } = option;
                const checked = values.includes(id);

                return (
                  <CommandItem
                    key={id}
                    value={id}
                    keywords={game ? [name, game] : [name]}
                    aria-label={optionText(option)}
                    aria-describedby={checked ? selectedId : undefined}
                    data-checked={checked}
                    disabled={updating || (atLimit && !checked)}
                    className="min-h-10 md:min-h-8"
                    onSelect={() => toggle(id)}
                  >
                    <Checkbox checked={checked} tabIndex={-1} aria-hidden className="pointer-events-none" />
                    <FilterOptionLabel option={option} stacked />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {atLimit && (
            <p role="status" className="px-2 pb-2 text-xs text-muted-foreground">
              {t("selectionLimit", { count: limit })}
            </p>
          )}
          {(clearable || footer) && (
            <div className="border-t p-1">
              {footer}
              {clearable && (
                <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>
                  {clearLabel}
                </Button>
              )}
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
