import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/cn";

type FilterSelectProps = {
  label: string;
  allLabel: string;
  searchPlaceholder: string;
  clearLabel: string;
  emptyText: string;
  values: string[];
  options: { id: string; name: string }[];
  className?: string;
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
  className,
  onChange,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.filter(({ id }) => values.includes(id));
  const summary = selected.length === 1 ? selected[0]?.name : allLabel;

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
          aria-expanded={open}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className={cn("truncate", values.length === 0 && "text-muted-foreground")}>{summary}</span>
          <span className="flex items-center gap-1.5">
            {selected.length > 1 && <Badge>{selected.length}</Badge>}
            <ChevronsUpDown className="text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map(({ id, name }) => {
                const checked = values.includes(id);

                return (
                  <CommandItem key={id} value={`${name} ${id}`} data-checked={checked} onSelect={() => toggle(id)}>
                    <Checkbox checked={checked} tabIndex={-1} aria-hidden className="pointer-events-none" />
                    <span className="truncate">{name}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {values.length > 0 && (
            <div className="border-t p-1">
              <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>
                {clearLabel}
              </Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
