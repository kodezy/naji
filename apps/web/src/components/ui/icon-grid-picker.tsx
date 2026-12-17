import { type ComponentType, type KeyboardEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/shared/cn";

const COLUMNS = 6;

export type PickerIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: COLUMNS,
  ArrowUp: -COLUMNS,
};

type IconGridPickerProps<Key extends string> = {
  value: Key;
  keys: readonly Key[];
  icons: Record<Key, PickerIcon>;
  nameOf: (key: Key) => string;
  label: string;
  variant?: "outline" | "ghost";
  className?: string;
  onChange: (icon: Key) => void;
};

export function IconGridPicker<Key extends string>({
  value,
  keys,
  icons,
  nameOf,
  label,
  variant = "outline",
  className,
  onChange,
}: IconGridPickerProps<Key>) {
  const [open, setOpen] = useState(false);
  const options = useRef<(HTMLButtonElement | null)[]>([]);
  const Current: PickerIcon = icons[value];

  function choose(icon: Key) {
    setOpen(false);

    if (icon !== value) {
      onChange(icon);
    }
  }

  function move(event: KeyboardEvent, index: number) {
    const step = STEPS[event.key];

    if (step === undefined) {
      return;
    }

    event.preventDefault();

    const next = (index + step + keys.length) % keys.length;

    options.current[next]?.focus();
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant={variant} size="icon" aria-label={label} className={className}>
          <Current aria-hidden className="size-4 shrink-0 text-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <fieldset aria-label={label} className="grid grid-cols-6 gap-1">
          {keys.map((icon, index) => {
            const selected = icon === value;
            const Icon: PickerIcon = icons[icon];

            return (
              <Tooltip key={icon}>
                <TooltipTrigger asChild>
                  <button
                    ref={(element) => {
                      options.current[index] = element;
                    }}
                    type="button"
                    aria-pressed={selected}
                    aria-label={nameOf(icon)}
                    tabIndex={selected ? 0 : -1}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                      selected && "bg-accent text-foreground",
                    )}
                    onClick={() => choose(icon)}
                    onKeyDown={(event) => move(event, index)}
                  >
                    <Icon className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{nameOf(icon)}</TooltipContent>
              </Tooltip>
            );
          })}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
