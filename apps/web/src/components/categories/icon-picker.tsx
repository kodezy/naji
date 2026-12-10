import { CATEGORY_ICON_KEYS, type CategoryIcon as CategoryIconKey } from "@naji/schemas";
import { type KeyboardEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { CATEGORY_ICONS, CategoryIcon } from "@/components/categories/category-icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/shared/cn";

const COLUMNS = 6;

const STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: COLUMNS,
  ArrowUp: -COLUMNS,
};

type IconPickerProps = {
  value: CategoryIconKey;
  label: string;
  variant?: "outline" | "ghost";
  className?: string;
  onChange: (icon: CategoryIconKey) => void;
};

export function IconPicker({ value, label, variant = "outline", className, onChange }: IconPickerProps) {
  const { t } = useTranslation("catalog");
  const [open, setOpen] = useState(false);
  const options = useRef<(HTMLButtonElement | null)[]>([]);

  function choose(icon: CategoryIconKey) {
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

    const next = (index + step + CATEGORY_ICON_KEYS.length) % CATEGORY_ICON_KEYS.length;

    options.current[next]?.focus();
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant={variant} size="icon" aria-label={label} className={className}>
          <CategoryIcon icon={value} className="text-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <fieldset aria-label={label} className="grid grid-cols-6 gap-1">
          {CATEGORY_ICON_KEYS.map((icon, index) => {
            const selected = icon === value;
            const Icon = CATEGORY_ICONS[icon];

            return (
              <Tooltip key={icon}>
                <TooltipTrigger asChild>
                  <button
                    ref={(element) => {
                      options.current[index] = element;
                    }}
                    type="button"
                    aria-pressed={selected}
                    aria-label={t(`icons.${icon}`)}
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
                <TooltipContent>{t(`icons.${icon}`)}</TooltipContent>
              </Tooltip>
            );
          })}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
