import type { Category } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/categories/category-icon";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/shared/cn";

type CategorySelectProps = {
  categories: Category[];
  value: string;
  label: string;
  className?: string;
  onChange: (id: string) => void;
};

export function CategorySelect({ categories, value, label, className, onChange }: CategorySelectProps) {
  const { t } = useTranslation("catalog");

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn("w-40", className)}>
        <SelectValue placeholder={t("category")} />
      </SelectTrigger>
      <SelectContent>
        {categories.map((category) => (
          <SelectItem key={category.id} value={category.id}>
            <CategoryIcon icon={category.icon} />
            {category.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
