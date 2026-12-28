import { NAME_MAX_LENGTH } from "@naji/schemas";
import { Check, ChevronsUpDown } from "lucide-react";
import { type KeyboardEvent, type ReactNode, type Ref, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/cn";
import { sameFoldedName } from "@/shared/format/name";

const NAVIGATION_KEYS = new Set(["ArrowDown", "ArrowUp", "Home", "End"]);

type Option = { id: string; name: string };

export type CreatableComboboxProps = {
  id?: string;
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  createLabel: (name: string) => string;
  newLabel: (name: string) => string;
  emptyText: string;
  noOptionsText?: string;
  value: string;
  selectedName?: string;
  pendingName: string;
  options: Option[];
  optionDetails?: Map<string, { value: string; description: string }>;
  allowCreate: boolean;
  emptyOption?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  ranked?: { summary: string; notice?: string; end?: ReactNode };
  onSearchChange?: (search: string) => void;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
};

export function CreatableCombobox(props: CreatableComboboxProps) {
  const { id, label, placeholder, value, pendingName, options, allowCreate, emptyOption, disabled, ranked } = props;
  const invalid = Boolean(props.invalid || props["aria-invalid"]);
  const [open, setOpen] = useState(false);
  const [openings, setOpenings] = useState(0);
  const [search, setSearch] = useState("");
  const typed = search.trim();
  const canCreate = allowCreate && typed !== "" && !options.some(({ name }) => sameFoldedName(name, typed));
  const createValue = `__create__${typed}`;
  const firstOption = options[0]?.id;
  const selectedName = props.selectedName ?? options.find((option) => option.id === value)?.name;
  const shown = selectedName ?? (pendingName ? props.newLabel(pendingName) : "");

  function changeSearch(next: string) {
    setSearch(next);
    props.onSearchChange?.(next.trim());
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    changeSearch("");

    if (next) {
      setOpenings((count) => count + 1);
    }
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={props.triggerRef}
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-invalid={invalid}
          aria-describedby={invalid ? props["aria-describedby"] : undefined}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", props.className)}
        >
          <span className={cn("truncate", !shown && "text-muted-foreground")}>{shown || placeholder}</span>
          <ChevronsUpDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent key={openings} align="start" className="w-(--radix-popover-trigger-width) p-0">
        <HighlightedCommand
          ranked={Boolean(ranked)}
          search={search}
          firstOption={firstOption}
          createValue={createValue}
        >
          <CommandInput
            maxLength={NAME_MAX_LENGTH}
            placeholder={props.searchPlaceholder}
            value={search}
            onValueChange={changeSearch}
          />
          <CommandList label={label}>
            <CommandEmpty>{(!typed && props.noOptionsText) || props.emptyText}</CommandEmpty>
            <CommandGroup>
              {emptyOption && (
                <CommandItem
                  value="__none__"
                  onSelect={() => {
                    props.onSelect("");
                    changeOpen(false);
                  }}
                >
                  <Check className={cn(value === "" && !pendingName ? "opacity-100" : "opacity-0")} />
                  {emptyOption}
                </CommandItem>
              )}
              {options.map((option) => {
                const detail = props.optionDetails?.get(option.id);

                return (
                  <CommandItem
                    key={option.id}
                    value={option.id}
                    keywords={[option.name]}
                    aria-description={detail?.description}
                    onSelect={() => {
                      props.onSelect(option.id);
                      changeOpen(false);
                    }}
                  >
                    <Check className={cn(option.id === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                    {detail && (
                      <span aria-hidden="true" className="text-muted-foreground tabular-nums">
                        {detail.value}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
              {canCreate && (
                <CommandItem
                  value={createValue}
                  onSelect={() => {
                    props.onCreate(typed);
                    changeOpen(false);
                  }}
                >
                  {props.createLabel(typed)}
                </CommandItem>
              )}
            </CommandGroup>
            {ranked?.end}
          </CommandList>
          {ranked && (
            <div role="status">
              <span className="sr-only">{ranked.summary}</span>
              {ranked.notice && <p className="border-t px-3 py-2 text-xs text-muted-foreground">{ranked.notice}</p>}
            </div>
          )}
        </HighlightedCommand>
      </PopoverContent>
    </Popover>
  );
}

type HighlightedCommandProps = {
  ranked: boolean;
  search: string;
  firstOption: string | undefined;
  createValue: string;
  children: ReactNode;
};

function HighlightedCommand({ ranked, search, firstOption, createValue, children }: HighlightedCommandProps) {
  const [highlighted, setHighlighted] = useState("");
  const navigatedSearch = useRef<string>(undefined);

  useEffect(() => {
    if (firstOption && highlighted === createValue && navigatedSearch.current !== search) {
      setHighlighted(firstOption);
    }
  }, [firstOption, highlighted, createValue, search]);

  function trackNavigation(event: KeyboardEvent) {
    if (NAVIGATION_KEYS.has(event.key)) {
      navigatedSearch.current = search;
    }
  }

  return (
    <Command
      shouldFilter={!ranked}
      value={ranked ? highlighted : undefined}
      onValueChange={setHighlighted}
      onKeyDown={trackNavigation}
      onPointerMove={() => {
        navigatedSearch.current = search;
      }}
    >
      {children}
    </Command>
  );
}
