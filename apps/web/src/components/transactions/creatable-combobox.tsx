import { NAME_MAX_LENGTH } from "@naji/schemas";
import { Check, ChevronsUpDown } from "lucide-react";
import { type Ref, useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/cn";
import { sameFoldedName } from "@/shared/format/name";

type Option = { id: string; name: string };

type CreatableComboboxProps = {
  id?: string;
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  createLabel: (name: string) => string;
  newLabel: (name: string) => string;
  emptyText: string;
  value: string;
  pendingName: string;
  options: Option[];
  optionStock?: Map<string, { value: string; description: string }>;
  allowCreate: boolean;
  emptyOption?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
};

export function CreatableCombobox(props: CreatableComboboxProps) {
  const { id, label, placeholder, value, pendingName, options, allowCreate, emptyOption, disabled } = props;
  const invalid = Boolean(props.invalid || props["aria-invalid"]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const typed = search.trim();
  const canCreate = allowCreate && typed !== "" && !options.some((option) => sameFoldedName(option.name, typed));
  const selected = options.find((option) => option.id === value);
  const shown = selected?.name ?? (pendingName ? props.newLabel(pendingName) : "");

  function close() {
    setOpen(false);
    setSearch("");
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setSearch("");
      }}
    >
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
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        <Command>
          <CommandInput
            maxLength={NAME_MAX_LENGTH}
            placeholder={props.searchPlaceholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>{props.emptyText}</CommandEmpty>
            <CommandGroup>
              {emptyOption && (
                <CommandItem
                  value="__none__"
                  onSelect={() => {
                    props.onSelect("");
                    close();
                  }}
                >
                  <Check className={cn(value === "" && !pendingName ? "opacity-100" : "opacity-0")} />
                  {emptyOption}
                </CommandItem>
              )}
              {options.map((option) => {
                const stock = props.optionStock?.get(option.id);

                return (
                  <CommandItem
                    key={option.id}
                    value={option.id}
                    keywords={[option.name]}
                    aria-description={stock?.description}
                    onSelect={() => {
                      props.onSelect(option.id);
                      close();
                    }}
                  >
                    <Check className={cn(option.id === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                    {stock && (
                      <span aria-hidden="true" className="text-muted-foreground tabular-nums">
                        {stock.value}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
              {canCreate && (
                <CommandItem
                  value={`__create__${typed}`}
                  onSelect={() => {
                    props.onCreate(typed);
                    close();
                  }}
                >
                  {props.createLabel(typed)}
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
