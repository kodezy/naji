import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { CommunityIcon } from "@/features/communities/components/community-icon";
import { MultiPicker } from "@/features/communities/components/multi-picker";
import { useRefetchOnFocus } from "@/features/communities/hooks/use-refetch-on-focus";
import { useCommunities } from "@/shared/api/use-collections";

type CommunityPickerProps = { value: string[]; onChange: (ids: string[]) => void };

export function CommunityPicker({ value, onChange }: CommunityPickerProps) {
  const { t } = useTranslation("communities");
  const communities = useCommunities();
  const options = (communities.data ?? []).map(({ id, name, icon }) => ({
    id,
    name,
    icon: <CommunityIcon icon={icon} className="size-3" />,
  }));

  const none = communities.data?.length === 0;

  useRefetchOnFocus(none, communities.refetch);

  return (
    <MultiPicker
      label={t("pickerLabel")}
      noneLabel={t("pickerNone")}
      searchLabel={t("pickerSearch")}
      clearLabel={t("pickerClear")}
      summary={value.length > 0 ? t("pickerSelected", { count: value.length }) : undefined}
      empty={
        none ? (
          <p className="text-sm text-muted-foreground">
            {t("pickerEmpty")}{" "}
            <Link
              to="/communities"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {t("pickerEmptyLink")}
            </Link>
          </p>
        ) : undefined
      }
      removeLabel={(name) => t("removeCommunity", { name })}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}
