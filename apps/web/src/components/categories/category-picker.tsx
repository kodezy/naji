import type { Category } from "@naji/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/categories/category-icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/cn";

type CategoryPickerProps = {
  itemId: string;
  itemName: string;
  categoryId: string | undefined;
  fallbackName?: string;
  categories: Category[];
  onChange: (categoryId: string) => void;
};

export function CategoryPicker({
  itemId,
  itemName,
  categoryId,
  fallbackName,
  categories,
  onChange,
}: CategoryPickerProps) {
  const { t } = useTranslation("catalog");
  const [open, setOpen] = useState(false);
  const current = categories.find((category) => category.id === categoryId)?.name ?? fallbackName;

  if (!current) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="max-w-40 px-2 font-normal text-muted-foreground"
          aria-label={t("categoryFor", { name: itemName })}
        >
          <span className="truncate">{current}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48 p-1">
        <fieldset className="m-0 flex flex-col border-0 p-0">
          <legend className="sr-only">{t("categoryFor", { name: itemName })}</legend>
          {categories.map((category) => {
            const selected = category.id === categoryId;

            return (
              <label
                key={category.id}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent has-[:focus-visible]:bg-accent",
                  selected && "bg-accent",
                )}
              >
                <input
                  type="radio"
                  name={`category-${itemId}`}
                  className="sr-only"
                  checked={selected}
                  onChange={() => {
                    setOpen(false);
                    onChange(category.id);
                  }}
                />
                <CategoryIcon icon={category.icon} />
                {category.name}
              </label>
            );
          })}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
