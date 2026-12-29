import { COMMUNITY_ICON_KEYS, type CommunityIcon as CommunityIconKey } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { IconGridPicker } from "@/components/ui/icon-grid-picker";
import { COMMUNITY_ICONS } from "@/features/communities/components/community-icon";

type CommunityIconPickerProps = {
  value: CommunityIconKey;
  label: string;
  variant?: "outline" | "ghost";
  className?: string;
  onChange: (icon: CommunityIconKey) => void;
};

export function CommunityIconPicker(props: CommunityIconPickerProps) {
  const { t } = useTranslation("communities");

  return (
    <IconGridPicker
      {...props}
      keys={COMMUNITY_ICON_KEYS}
      icons={COMMUNITY_ICONS}
      nameOf={(icon) => t(`icons.${icon}`)}
    />
  );
}
