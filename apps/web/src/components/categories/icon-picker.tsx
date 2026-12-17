import { CATEGORY_ICON_KEYS, type CategoryIcon as CategoryIconKey } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { CATEGORY_ICONS } from "@/components/categories/category-icon";
import { IconGridPicker } from "@/components/ui/icon-grid-picker";

type IconPickerProps = {
  value: CategoryIconKey;
  label: string;
  variant?: "outline" | "ghost";
  className?: string;
  onChange: (icon: CategoryIconKey) => void;
};

export function IconPicker(props: IconPickerProps) {
  const { t } = useTranslation("catalog");

  return (
    <IconGridPicker {...props} keys={CATEGORY_ICON_KEYS} icons={CATEGORY_ICONS} nameOf={(icon) => t(`icons.${icon}`)} />
  );
}
