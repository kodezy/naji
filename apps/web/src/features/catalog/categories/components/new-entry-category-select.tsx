import type { Category, ReferenceCategoryRef } from "@naji/schemas";
import type { Ref } from "react";

import { FieldControl } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategoryIcon } from "@/components/values/category-icon";
import { findPickedCategory } from "@/features/catalog/reference/utils/reference-pick";

const FROM_REFERENCE = "__reference__";

type NewEntryCategorySelectProps = {
  id?: string;
  label: string;
  placeholder: string;
  categories: Category[];
  picked?: ReferenceCategoryRef;
  value: string;
  withIcons?: boolean;
  className?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  onChange: (categoryId: string) => void;
};

export function NewEntryCategorySelect({
  id,
  label,
  placeholder,
  categories,
  picked,
  value,
  withIcons = false,
  className = "w-full",
  triggerRef,
  onChange,
}: NewEntryCategorySelectProps) {
  const fallback = picked && findPickedCategory(categories, picked);
  const missing = fallback ? undefined : picked;
  const shown = value || fallback?.id || (missing ? FROM_REFERENCE : "");

  return (
    <Select
      value={shown}
      onValueChange={(next) => onChange(next === FROM_REFERENCE || next === fallback?.id ? "" : next)}
    >
      <FieldControl>
        <SelectTrigger id={id} ref={triggerRef} aria-label={label} className={className}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
      </FieldControl>
      <SelectContent>
        {categories.map((category) => (
          <SelectItem key={category.id} value={category.id}>
            {withIcons && <CategoryIcon icon={category.icon} />}
            {category.name}
          </SelectItem>
        ))}
        {missing && (
          <SelectItem value={FROM_REFERENCE}>
            {withIcons && <CategoryIcon icon={missing.icon} />}
            {missing.name}
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
